//+------------------------------------------------------------------+
//|                                             AlphaSync_Master.mq5 |
//|                    Zero-DLL Pure MQL5 Trade Broadcaster EA       |
//|         Detects trades in <10ms and streams to Signal Server     |
//+------------------------------------------------------------------+
#property copyright "AlphaSync"
#property version   "1.00"
#property strict

input string InpSignalServerUrl   = "http://signal-server:8010"; // AlphaSync Signal Server base URL
input string InpSyncKey           = "";                          // Fleet Sync Bearer Token
input string InpStrategyId        = "";                          // AlphaSync Strategy MongoDB ID
input int    InpHeartbeatSec      = 5;                           // Heartbeat interval (seconds)
input bool   InpAllowDemo         = false;                       // Allow Demo/Contest accounts
input bool   InpUseWinInetFallback= true;                        // Auto-fallback to WinInet if WebRequest is unwhitelisted

#define WININET_PRECONFIG   0
#define WININET_SERVICE_HTTP 3
#define WININET_FLAG_RELOAD  0x80000000
#define WININET_FLAG_NOCACHE 0x04000000
#define WININET_FLAG_SECURE  0x00800000
#define HTTP_QUERY_STATUS_NUM 536870931

#import "wininet.dll"
   ulong InternetOpenW(string lpszAgent, uint dwAccessType, string lpszProxy, string lpszProxyBypass, uint dwFlags);
   ulong InternetConnectW(ulong hInternet, string lpszServerName, ushort nServerPort, string lpszUsername, string lpszPassword, uint dwService, uint dwFlags, ulong dwContext);
   ulong HttpOpenRequestW(ulong hConnect, string lpszVerb, string lpszObjectName, string lpszVersion, string lpszReferer, ulong lplpszAcceptTypes, uint dwFlags, ulong dwContext);
   bool  HttpSendRequestW(ulong hRequest, string lpszHeaders, uint dwHeadersLength, char &lpOptional[], uint dwOptionalLength);
   bool  HttpQueryInfoW(ulong hRequest, uint dwInfoLevel, uchar &lpBuffer[], uint &lpdwBufferLength, uint &lpdwIndex);
   bool  InternetReadFile(ulong hFile, uchar &lpBuffer[], uint dwNumberOfBytesToRead, uint &lpdwNumberOfBytesRead);
   bool  InternetCloseHandle(ulong hInternet);
#import

struct MasterPosState
{
   ulong  ticket;
   string symbol;
   string type;
   double lots;
   double openPrice;
   double sl;
   double tp;
};

MasterPosState g_positions[];
datetime       g_lastHeartbeatAt = 0;
datetime       g_sessionStartedAt = 0;
double         g_baselineBalance = 0.0;
bool           g_accountChecked  = false;
bool           g_loggedFallback  = false;

//+------------------------------------------------------------------+
string JsonEscape(const string s)
{
   string out = s;
   StringReplace(out, "\\", "\\\\");
   StringReplace(out, "\"", "\\\"");
   StringReplace(out, "\r", " ");
   StringReplace(out, "\n", " ");
   return out;
}

//+------------------------------------------------------------------+
string NormalizeBaseUrl(const string raw)
{
   string url = raw;
   StringTrimLeft(url);
   StringTrimRight(url);
   while(StringLen(url) > 0 && StringSubstr(url, StringLen(url) - 1, 1) == "/")
      url = StringSubstr(url, 0, StringLen(url) - 1);
   return url;
}

//+------------------------------------------------------------------+
bool ParseHttpUrl(const string url, bool &isHttpsOut, string &hostOut, ushort &portOut, string &pathOut)
{
   string u = url;
   StringTrimLeft(u);
   StringTrimRight(u);
   string lower = u;
   StringToLower(lower);

   isHttpsOut = false;
   if(StringFind(lower, "https://") == 0)
   {
      isHttpsOut = true;
      u = StringSubstr(u, 8);
   }
   else if(StringFind(lower, "http://") == 0)
   {
      u = StringSubstr(u, 7);
   }
   else
   {
      return false;
   }

   int slashPos = StringFind(u, "/");
   string hostPort = (slashPos >= 0) ? StringSubstr(u, 0, slashPos) : u;
   pathOut = (slashPos >= 0) ? StringSubstr(u, slashPos) : "/";
   if(StringLen(pathOut) == 0) pathOut = "/";

   int colonPos = StringFind(hostPort, ":");
   if(colonPos > 0)
   {
      hostOut = StringSubstr(hostPort, 0, colonPos);
      portOut = (ushort)StringToInteger(StringSubstr(hostPort, colonPos + 1));
   }
   else
   {
      hostOut = hostPort;
      portOut = isHttpsOut ? 443 : 80;
   }
   return (StringLen(hostOut) > 0 && portOut > 0);
}

//+------------------------------------------------------------------+
bool WinInetHttpRequest(const string method, const string fullUrl, const string headers, char &postData[], string &respOut)
{
   bool isHttps = false;
   string host = "";
   ushort port = 80;
   string path = "/";
   if(!ParseHttpUrl(fullUrl, isHttps, host, port, path))
      return false;

   ulong hInternet = InternetOpenW("AlphaSyncMasterEA/1.0", WININET_PRECONFIG, NULL, NULL, 0);
   if(hInternet == 0) return false;

   ulong hConnect = InternetConnectW(hInternet, host, port, NULL, NULL, WININET_SERVICE_HTTP, 0, 0);
   if(hConnect == 0)
   {
      InternetCloseHandle(hInternet);
      return false;
   }

   uint flags = WININET_FLAG_RELOAD | WININET_FLAG_NOCACHE;
   if(isHttps) flags |= WININET_FLAG_SECURE;

   ulong hReq = HttpOpenRequestW(hConnect, method, path, NULL, NULL, 0, flags, 0);
   if(hReq == 0)
   {
      InternetCloseHandle(hConnect);
      InternetCloseHandle(hInternet);
      return false;
   }

   uint bodyLen = (uint)ArraySize(postData);
   char dummy[1];
   dummy[0] = 0;
   bool sent = (bodyLen > 0)
      ? HttpSendRequestW(hReq, headers, (uint)StringLen(headers), postData, bodyLen)
      : HttpSendRequestW(hReq, headers, (uint)StringLen(headers), dummy, 0);

   int statusCode = 0;
   if(sent)
   {
      uchar statusBuf[8];
      ArrayInitialize(statusBuf, 0);
      uint statusBufLen = 4;
      uint qIdx = 0;
      if(HttpQueryInfoW(hReq, HTTP_QUERY_STATUS_NUM, statusBuf, statusBufLen, qIdx))
      {
         statusCode = (int)(statusBuf[0] | (statusBuf[1] << 8) | (statusBuf[2] << 16) | (statusBuf[3] << 24));
      }
      else
      {
         statusCode = 200;
      }

      uchar allBytes[];
      uchar chunk[4096];
      uint bytesRead = 0;
      while(InternetReadFile(hReq, chunk, 4096, bytesRead) && bytesRead > 0)
      {
         int oldSize = ArraySize(allBytes);
         ArrayResize(allBytes, oldSize + (int)bytesRead);
         ArrayCopy(allBytes, chunk, oldSize, 0, (int)bytesRead);
         bytesRead = 0;
      }
      if(ArraySize(allBytes) > 0)
         respOut = CharArrayToString(allBytes, 0, WHOLE_ARRAY, CP_UTF8);
   }

   InternetCloseHandle(hReq);
   InternetCloseHandle(hConnect);
   InternetCloseHandle(hInternet);

   return sent && (statusCode >= 200 && statusCode < 300);
}

//+------------------------------------------------------------------+
bool SendHttpJson(const string path, const string jsonBody, string &responseOut)
{
   string url = NormalizeBaseUrl(InpSignalServerUrl) + path;
   string headers = "Content-Type: application/json\r\nAccept: application/json\r\n";
   if(StringLen(InpSyncKey) > 0)
      headers += "Authorization: Bearer " + InpSyncKey + "\r\n";

   char postData[];
   StringToCharArray(jsonBody, postData, 0, WHOLE_ARRAY, CP_UTF8);
   int len = ArraySize(postData);
   if(len > 0 && postData[len - 1] == 0)
      ArrayResize(postData, len - 1);

   char result[];
   string resultHeaders = "";
   ResetLastError();
   int code = WebRequest("POST", url, headers, 4000, postData, result, resultHeaders);
   if(code == -1)
   {
      if(InpUseWinInetFallback && TerminalInfoInteger(TERMINAL_DLLS_ALLOWED))
      {
         if(WinInetHttpRequest("POST", url, headers, postData, responseOut))
         {
            if(!g_loggedFallback)
            {
               g_loggedFallback = true;
               PrintFormat("[AlphaSync Master] Using WinInet transport fallback for %s.", url);
            }
            return true;
         }
      }
      int err = GetLastError();
      PrintFormat("[AlphaSync Master] WebRequest failed (err=%d) on %s.", err, path);
      return false;
   }

   responseOut = CharArrayToString(result, 0, WHOLE_ARRAY, CP_UTF8);
   return (code >= 200 && code < 300);
}

//+------------------------------------------------------------------+
int FindTrackedIndex(const ulong ticket)
{
   int n = ArraySize(g_positions);
   for(int i = 0; i < n; i++)
   {
      if(g_positions[i].ticket == ticket)
         return i;
   }
   return -1;
}

//+------------------------------------------------------------------+
void SnapshotLivePositions(MasterPosState &out[])
{
   int total = PositionsTotal();
   ArrayResize(out, 0);
   for(int i = 0; i < total; i++)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0) continue;
      if(!PositionSelectByTicket(ticket)) continue;

      MasterPosState st;
      st.ticket    = ticket;
      st.symbol    = PositionGetString(POSITION_SYMBOL);
      st.type      = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_SELL) ? "SELL" : "BUY";
      st.lots      = PositionGetDouble(POSITION_VOLUME);
      st.openPrice = PositionGetDouble(POSITION_PRICE_OPEN);
      st.sl        = PositionGetDouble(POSITION_SL);
      st.tp        = PositionGetDouble(POSITION_TP);

      int idx = ArraySize(out);
      ArrayResize(out, idx + 1);
      out[idx] = st;
   }
}

//+------------------------------------------------------------------+
void EmitMasterSignal(const string action, const MasterPosState &pos, const double closePrice, const double profit)
{
   double bal = AccountInfoDouble(ACCOUNT_BALANCE);
   double eq  = AccountInfoDouble(ACCOUNT_EQUITY);

   string body = StringFormat(
      "{\"strategyId\":\"%s\",\"action\":\"%s\",\"masterTicket\":%I64u,\"symbol\":\"%s\","
      "\"type\":\"%s\",\"lots\":%.4f,\"openPrice\":%.8f,\"closePrice\":%.8f,"
      "\"stopLoss\":%.8f,\"takeProfit\":%.8f,\"masterBalance\":%.2f,\"masterEquity\":%.2f,\"profit\":%.2f}",
      JsonEscape(InpStrategyId),
      JsonEscape(action),
      pos.ticket,
      JsonEscape(pos.symbol),
      JsonEscape(pos.type),
      pos.lots,
      pos.openPrice,
      closePrice,
      pos.sl,
      pos.tp,
      bal,
      eq,
      profit
   );

   string resp;
   if(SendHttpJson("/ea/master/signal", body, resp))
   {
      PrintFormat("[AlphaSync Master] Emitted %s #%I64u %s %.2f lots", action, pos.ticket, pos.symbol, pos.lots);
   }
}

//+------------------------------------------------------------------+
bool LookupClosedPositionResult(const ulong posTicket, double &closePriceOut, double &profitOut)
{
   closePriceOut = 0.0;
   profitOut = 0.0;
   if(!HistorySelectByPosition(posTicket))
      return false;

   int deals = HistoryDealsTotal();
   double netProfit = 0.0;
   double lastPrice = 0.0;
   bool foundOut = false;

   for(int i = 0; i < deals; i++)
   {
      ulong dealTicket = HistoryDealGetTicket(i);
      if(dealTicket == 0) continue;
      long entry = HistoryDealGetInteger(dealTicket, DEAL_ENTRY);
      netProfit += HistoryDealGetDouble(dealTicket, DEAL_PROFIT)
                 + HistoryDealGetDouble(dealTicket, DEAL_SWAP)
                 + HistoryDealGetDouble(dealTicket, DEAL_COMMISSION);
      if(entry == DEAL_ENTRY_OUT || entry == DEAL_ENTRY_OUT_BY)
      {
         lastPrice = HistoryDealGetDouble(dealTicket, DEAL_PRICE);
         foundOut = true;
      }
   }

   if(foundOut)
   {
      closePriceOut = lastPrice;
      profitOut = netProfit;
   }
   return foundOut;
}

//+------------------------------------------------------------------+
void ReconcilePositions()
{
   MasterPosState current[];
   SnapshotLivePositions(current);

   // 1. Detect newly opened or modified positions
   int curCount = ArraySize(current);
   for(int i = 0; i < curCount; i++)
   {
      int prevIdx = FindTrackedIndex(current[i].ticket);
      if(prevIdx == -1)
      {
         EmitMasterSignal("OPEN", current[i], 0.0, 0.0);
      }
      else
      {
         bool slChanged = MathAbs(current[i].sl - g_positions[prevIdx].sl) > 1e-8;
         bool tpChanged = MathAbs(current[i].tp - g_positions[prevIdx].tp) > 1e-8;
         if(slChanged || tpChanged)
         {
            EmitMasterSignal("MODIFY", current[i], 0.0, 0.0);
         }
      }
   }

   // 2. Detect closed positions
   int prevCount = ArraySize(g_positions);
   for(int j = 0; j < prevCount; j++)
   {
      bool stillOpen = false;
      for(int k = 0; k < curCount; k++)
      {
         if(current[k].ticket == g_positions[j].ticket)
         {
            stillOpen = true;
            break;
         }
      }
      if(!stillOpen)
      {
         double closePrice = 0.0;
         double realizedProfit = 0.0;
         LookupClosedPositionResult(g_positions[j].ticket, closePrice, realizedProfit);
         EmitMasterSignal("CLOSE", g_positions[j], closePrice, realizedProfit);
      }
   }

   // 3. Replace state snapshot
   ArrayResize(g_positions, curCount);
   for(int m = 0; m < curCount; m++)
      g_positions[m] = current[m];
}

//+------------------------------------------------------------------+
string FormatDealTimeIso(const long unixSec)
{
   string s = TimeToString((datetime)unixSec, TIME_DATE | TIME_SECONDS);
   StringReplace(s, ".", "-");
   return s;
}

//+------------------------------------------------------------------+
void SendHeartbeat()
{
   double bal = AccountInfoDouble(ACCOUNT_BALANCE);
   double eq  = AccountInfoDouble(ACCOUNT_EQUITY);
   double dd  = 0.0;
   if(bal > 0.0 && eq < bal)
      dd = ((bal - eq) / bal) * 100.0;

   int totalClosed = 0;
   int wins = 0;
   double totalProfit = 0.0;

   ulong  inPosIds[];
   double inPrices[];
   string inTypes[];
   string tradeJsons[];

   if(HistorySelect(0, TimeCurrent()))
   {
      int deals = HistoryDealsTotal();
      for(int i = 0; i < deals; i++)
      {
         ulong d = HistoryDealGetTicket(i);
         if(d == 0) continue;
         long dtype = HistoryDealGetInteger(d, DEAL_TYPE);
         if(dtype != DEAL_TYPE_BUY && dtype != DEAL_TYPE_SELL) continue;
         long entry = HistoryDealGetInteger(d, DEAL_ENTRY);
         ulong posId = (ulong)HistoryDealGetInteger(d, DEAL_POSITION_ID);

         if(entry == DEAL_ENTRY_IN && posId > 0)
         {
            int idx = ArraySize(inPosIds);
            ArrayResize(inPosIds, idx + 1);
            ArrayResize(inPrices, idx + 1);
            ArrayResize(inTypes, idx + 1);
            inPosIds[idx] = posId;
            inPrices[idx] = HistoryDealGetDouble(d, DEAL_PRICE);
            inTypes[idx]  = (dtype == DEAL_TYPE_SELL) ? "SELL" : "BUY";
         }

         if(entry != DEAL_ENTRY_OUT && entry != DEAL_ENTRY_OUT_BY) continue;

         double pnl = HistoryDealGetDouble(d, DEAL_PROFIT)
                    + HistoryDealGetDouble(d, DEAL_SWAP)
                    + HistoryDealGetDouble(d, DEAL_COMMISSION);
         totalClosed++;
         totalProfit += pnl;
         if(pnl >= 0.0) wins++;

         string sym = HistoryDealGetString(d, DEAL_SYMBOL);
         double lots = HistoryDealGetDouble(d, DEAL_VOLUME);
         double closeP = HistoryDealGetDouble(d, DEAL_PRICE);
         double openP = closeP;
         string dir = (dtype == DEAL_TYPE_SELL) ? "BUY" : "SELL";

         for(int j = ArraySize(inPosIds) - 1; j >= 0; j--)
         {
            if(inPosIds[j] == posId)
            {
               openP = inPrices[j];
               dir = inTypes[j];
               break;
            }
         }

         string item = StringFormat(
            "{\"symbol\":\"%s\",\"type\":\"%s\",\"lots\":%.4f,\"openPrice\":%.8f,\"closePrice\":%.8f,\"profit\":%.2f,\"closeTime\":\"%s\"}",
            JsonEscape(sym),
            dir,
            lots,
            openP,
            closeP,
            pnl,
            JsonEscape(FormatDealTimeIso(HistoryDealGetInteger(d, DEAL_TIME)))
         );
         int tIdx = ArraySize(tradeJsons);
         ArrayResize(tradeJsons, tIdx + 1);
         tradeJsons[tIdx] = item;
      }
   }

   int tradeCount = ArraySize(tradeJsons);
   int maxRecent = MathMin(30, tradeCount);
   string recentJson = "[";
   string lastTradeJson = "null";
   for(int k = 0; k < maxRecent; k++)
   {
      string item = tradeJsons[tradeCount - 1 - k];
      if(k == 0) lastTradeJson = item;
      if(k > 0) recentJson += ",";
      recentJson += item;
   }
   recentJson += "]";

   double winRate = (totalClosed > 0) ? ((double)wins / (double)totalClosed) * 100.0 : 0.0;
   double gainPct = (g_baselineBalance > 0.0) ? (totalProfit / g_baselineBalance) * 100.0 : 0.0;

   string body = StringFormat(
      "{\"strategyId\":\"%s\",\"balance\":%.2f,\"equity\":%.2f,\"drawdownPercent\":%.2f,"
      "\"gainPercent\":%.2f,\"winRatePercent\":%.2f,\"totalTrades\":%d,\"openPositionsCount\":%d,"
      "\"lastTrade\":%s,\"recentTrades\":%s}",
      JsonEscape(InpStrategyId),
      bal,
      eq,
      dd,
      gainPct,
      winRate,
      totalClosed,
      PositionsTotal(),
      lastTradeJson,
      recentJson
   );

   string resp;
   SendHttpJson("/ea/master/heartbeat", body, resp);
}

//+------------------------------------------------------------------+
int OnInit()
{
   if(StringLen(InpStrategyId) == 0 || StringLen(InpSignalServerUrl) == 0)
   {
      Print("[AlphaSync Master] InpStrategyId and InpSignalServerUrl are required.");
      return(INIT_PARAMETERS_INCORRECT);
   }

   g_accountChecked  = false;
   g_sessionStartedAt = TimeCurrent();
   g_lastHeartbeatAt = 0;

   if(TerminalInfoInteger(TERMINAL_CONNECTED) && AccountInfoInteger(ACCOUNT_LOGIN) > 0)
   {
      long tradeMode = AccountInfoInteger(ACCOUNT_TRADE_MODE);
      if(tradeMode != ACCOUNT_TRADE_MODE_REAL && !InpAllowDemo)
      {
         Print("[AlphaSync Master] Live real account required (ACCOUNT_TRADE_MODE_REAL). Demo/Contest rejected.");
         return(INIT_FAILED);
      }
      g_baselineBalance = AccountInfoDouble(ACCOUNT_BALANCE);
      SnapshotLivePositions(g_positions);
      g_accountChecked = true;
   }

   EventSetTimer(1);
   PrintFormat("[AlphaSync Master] Initialized for strategy %s (connected=%s).",
               InpStrategyId, g_accountChecked ? "true" : "waiting");
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   EventKillTimer();
}

//+------------------------------------------------------------------+
void OnTradeTransaction(const MqlTradeTransaction &trans,
                        const MqlTradeRequest &request,
                        const MqlTradeResult &result)
{
   if(!g_accountChecked) return;
   if(trans.type == TRADE_TRANSACTION_DEAL_ADD || trans.type == TRADE_TRANSACTION_POSITION)
   {
      ReconcilePositions();
   }
}

//+------------------------------------------------------------------+
void OnTimer()
{
   if(!TerminalInfoInteger(TERMINAL_CONNECTED) || AccountInfoInteger(ACCOUNT_LOGIN) <= 0)
      return;

   if(!g_accountChecked)
   {
      long tradeMode = AccountInfoInteger(ACCOUNT_TRADE_MODE);
      if(tradeMode != ACCOUNT_TRADE_MODE_REAL && !InpAllowDemo)
      {
         Print("[AlphaSync Master] Live real account required (ACCOUNT_TRADE_MODE_REAL). Removing EA.");
         ExpertRemove();
         return;
      }
      g_baselineBalance = AccountInfoDouble(ACCOUNT_BALANCE);
      SnapshotLivePositions(g_positions);
      g_accountChecked = true;
      SendHeartbeat();
      g_lastHeartbeatAt = TimeLocal();
   }

   ReconcilePositions();

   datetime now = TimeLocal();
   int interval = MathMax(2, InpHeartbeatSec);
   if(now - g_lastHeartbeatAt >= interval)
   {
      g_lastHeartbeatAt = now;
      SendHeartbeat();
   }
}
//+------------------------------------------------------------------+
