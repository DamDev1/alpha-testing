//+------------------------------------------------------------------+
//|                                             AlphaSync_Master.mq5 |
//|                    Zero-DLL Pure MQL5 Trade Broadcaster EA       |
//|         Detects trades in <10ms and streams to Signal Server     |
//+------------------------------------------------------------------+
#property copyright "AlphaSync"
#property version   "1.00"
#property strict

input string InpSignalServerUrl = "http://signal-server:8010"; // AlphaSync Signal Server base URL
input string InpSyncKey         = "";                          // Fleet Sync Bearer Token
input string InpStrategyId      = "";                          // AlphaSync Strategy MongoDB ID
input int    InpHeartbeatSec    = 5;                           // Heartbeat interval (seconds)
input bool   InpAllowDemo       = false;                       // Allow Demo/Contest accounts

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
      int err = GetLastError();
      PrintFormat("[AlphaSync Master] WebRequest failed (err=%d) on %s. Add base URL to Tools -> Options -> Expert Advisors -> Allow WebRequest.", err, path);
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
         if(entry != DEAL_ENTRY_OUT && entry != DEAL_ENTRY_OUT_BY) continue;

         double pnl = HistoryDealGetDouble(d, DEAL_PROFIT)
                    + HistoryDealGetDouble(d, DEAL_SWAP)
                    + HistoryDealGetDouble(d, DEAL_COMMISSION);
         totalClosed++;
         totalProfit += pnl;
         if(pnl >= 0.0) wins++;
      }
   }

   double winRate = (totalClosed > 0) ? ((double)wins / (double)totalClosed) * 100.0 : 0.0;
   double gainPct = (g_baselineBalance > 0.0) ? (totalProfit / g_baselineBalance) * 100.0 : 0.0;

   string body = StringFormat(
      "{\"strategyId\":\"%s\",\"balance\":%.2f,\"equity\":%.2f,\"drawdownPercent\":%.2f,"
      "\"gainPercent\":%.2f,\"winRatePercent\":%.2f,\"totalTrades\":%d,\"openPositionsCount\":%d}",
      JsonEscape(InpStrategyId),
      bal,
      eq,
      dd,
      gainPct,
      winRate,
      totalClosed,
      PositionsTotal()
   );

   string resp;
   SendHttpJson("/ea/master/heartbeat", body, resp);
}

//+------------------------------------------------------------------+
int OnInit()
{
   long tradeMode = AccountInfoInteger(ACCOUNT_TRADE_MODE);
   if(tradeMode != ACCOUNT_TRADE_MODE_REAL && !InpAllowDemo)
   {
      Print("[AlphaSync Master] Live real account required (ACCOUNT_TRADE_MODE_REAL). Demo/Contest rejected.");
      return(INIT_FAILED);
   }

   if(StringLen(InpStrategyId) == 0 || StringLen(InpSignalServerUrl) == 0)
   {
      Print("[AlphaSync Master] InpStrategyId and InpSignalServerUrl are required.");
      return(INIT_PARAMETERS_INCORRECT);
   }

   g_sessionStartedAt = TimeCurrent();
   g_baselineBalance  = AccountInfoDouble(ACCOUNT_BALANCE);
   SnapshotLivePositions(g_positions);
   g_lastHeartbeatAt = 0;

   EventSetTimer(1);
   PrintFormat("[AlphaSync Master] Initialized for strategy %s (%d existing open positions).", InpStrategyId, ArraySize(g_positions));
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
   if(trans.type == TRADE_TRANSACTION_DEAL_ADD || trans.type == TRADE_TRANSACTION_POSITION)
   {
      ReconcilePositions();
   }
}

//+------------------------------------------------------------------+
void OnTimer()
{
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
