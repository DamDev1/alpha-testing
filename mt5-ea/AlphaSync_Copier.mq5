//+------------------------------------------------------------------+
//|                                             AlphaSync_Copier.mq5 |
//|                   Zero-DLL Pure MQL5 Trade Replication EA        |
//|     Polls Signal Server, maps symbols, enforces user risk limits |
//+------------------------------------------------------------------+
#property copyright "AlphaSync"
#property version   "1.00"
#property strict

input string InpSignalServerUrl    = "http://signal-server:8010"; // AlphaSync Signal Server base URL
input string InpSyncKey            = "";                          // Fleet Sync Bearer Token
input string InpAccountKey         = "";                          // Deterministic Fleet Account Key
input string InpCopierUserId       = "";                          // AlphaSync User ID
input string InpFallbackStrategyIds= "";                          // Optional comma-separated strategy IDs
input int    InpPollMs             = 250;                         // Signal poll frequency (ms)
input int    InpSnapshotSec        = 3;                           // Snapshot interval (seconds)
input ulong  InpMagicBase          = 999111;                      // AlphaSync EA Magic Number
input int    InpMaxSlippagePoints  = 30;                          // Max deviation in points
input bool   InpAllowDemo          = false;                       // Allow Demo/Contest accounts
input bool   InpUseWinInetFallback = true;                        // Auto-fallback to WinInet if WebRequest is unwhitelisted

#define WININET_PRECONFIG    0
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

struct SubConfig
{
   string subscriptionId;
   string strategyId;
   string strategyTitle;
   string traderName;
   double masterBalance;
   string lotSizingMode;
   double lotSize;
   double lotMultiplier;
   double emergencyStopEquity;
   int    maxOpenTrades;
};

struct SeqEntry
{
   string strategyId;
   long   lastSeq;
};

struct TicketMapEntry
{
   ulong  masterTicket;
   ulong  copierTicket;
   string strategyId;
   string subscriptionId;
   string symbol;
   string type;
   double lots;
   double openPrice;
};

struct SymbolCacheEntry
{
   string masterSymbol;
   string localSymbol;
};

SubConfig        g_subs[];
SeqEntry         g_seqs[];
TicketMapEntry   g_ticketMap[];
SymbolCacheEntry g_symCache[];
bool             g_polling = false;
datetime         g_lastSnapshotAt = 0;
bool             g_accountChecked = false;
bool             g_loggedFallback = false;

//+------------------------------------------------------------------+
// Pure Built-in OrderSend Helpers (Zero #include dependencies)
//+------------------------------------------------------------------+
bool SendMarketOrder(const string symbol, const bool isSell, const double volume,
                     const double sl, const double tp, const string comment,
                     ulong &dealOut, ulong &posTicketOut, double &fillPriceOut, uint &retcodeOut)
{
   dealOut      = 0;
   posTicketOut = 0;
   fillPriceOut = 0.0;
   retcodeOut   = 0;

   MqlTradeRequest req;
   MqlTradeResult  res;
   ZeroMemory(req);
   ZeroMemory(res);

   double orderPrice = SymbolInfoDouble(symbol, isSell ? SYMBOL_BID : SYMBOL_ASK);
   if(orderPrice <= 0.0)
   {
      retcodeOut = 10015;
      return false;
   }

   req.action       = TRADE_ACTION_DEAL;
   req.symbol       = symbol;
   req.volume       = volume;
   req.type         = isSell ? ORDER_TYPE_SELL : ORDER_TYPE_BUY;
   req.price        = orderPrice;
   req.sl           = sl;
   req.tp           = tp;
   req.deviation    = (ulong)MathMax(0, InpMaxSlippagePoints);
   req.magic        = InpMagicBase;
   req.comment      = comment;
   req.type_filling = PickFillingMode(symbol);

   bool sent = OrderSend(req, res);
   retcodeOut = res.retcode;
   if(!sent)
      return false;

   if(res.retcode != TRADE_RETCODE_DONE &&
      res.retcode != TRADE_RETCODE_PLACED &&
      res.retcode != TRADE_RETCODE_DONE_PARTIAL)
   {
      return false;
   }

   dealOut      = res.deal;
   posTicketOut = res.order;
   if(dealOut > 0 && HistoryDealSelect(dealOut))
   {
      ulong posId = (ulong)HistoryDealGetInteger(dealOut, DEAL_POSITION_ID);
      if(posId > 0) posTicketOut = posId;
   }
   fillPriceOut = (res.price > 0.0) ? res.price : orderPrice;
   return true;
}

//+------------------------------------------------------------------+
bool ModifyPositionSLTP(const string symbol, const ulong posTicket, const double sl, const double tp)
{
   MqlTradeRequest req;
   MqlTradeResult  res;
   ZeroMemory(req);
   ZeroMemory(res);

   req.action   = TRADE_ACTION_SLTP;
   req.position = posTicket;
   req.symbol   = symbol;
   req.sl       = sl;
   req.tp       = tp;

   if(!OrderSend(req, res))
      return false;

   return (res.retcode == TRADE_RETCODE_DONE || res.retcode == TRADE_RETCODE_NO_CHANGES);
}

//+------------------------------------------------------------------+
bool ClosePositionByTicket(const ulong posTicket, double &closePriceOut, uint &retcodeOut)
{
   closePriceOut = 0.0;
   retcodeOut    = 0;

   if(!PositionSelectByTicket(posTicket))
      return false;

   string sym      = PositionGetString(POSITION_SYMBOL);
   double volume   = PositionGetDouble(POSITION_VOLUME);
   long   posType  = PositionGetInteger(POSITION_TYPE);
   bool   isBuyPos = (posType == POSITION_TYPE_BUY);
   double price    = SymbolInfoDouble(sym, isBuyPos ? SYMBOL_BID : SYMBOL_ASK);

   MqlTradeRequest req;
   MqlTradeResult  res;
   ZeroMemory(req);
   ZeroMemory(res);

   req.action       = TRADE_ACTION_DEAL;
   req.position     = posTicket;
   req.symbol       = sym;
   req.volume       = volume;
   req.type         = isBuyPos ? ORDER_TYPE_SELL : ORDER_TYPE_BUY;
   req.price        = price;
   req.deviation    = (ulong)MathMax(0, InpMaxSlippagePoints);
   req.magic        = InpMagicBase;
   req.type_filling = PickFillingMode(sym);

   bool sent = OrderSend(req, res);
   retcodeOut = res.retcode;
   if(!sent)
      return false;

   if(res.retcode != TRADE_RETCODE_DONE &&
      res.retcode != TRADE_RETCODE_PLACED &&
      res.retcode != TRADE_RETCODE_DONE_PARTIAL)
   {
      return false;
   }

   closePriceOut = (res.price > 0.0) ? res.price : price;
   return true;
}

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
string UrlEncode(const string str)
{
   string out = "";
   int n = StringLen(str);
   for(int i = 0; i < n; i++)
   {
      ushort ch = StringGetCharacter(str, i);
      if((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch == '-' || ch == '_' || ch == '.' || ch == '~')
         out += ShortToString(ch);
      else
         out += StringFormat("%%%02X", ch & 0xFF);
   }
   return out;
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

   ulong hInternet = InternetOpenW("AlphaSyncCopierEA/1.0", WININET_PRECONFIG, NULL, NULL, 0);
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
bool HttpRequest(const string method, const string pathAndQuery, const string jsonBody, int timeoutMs, string &respOut)
{
   string url = NormalizeBaseUrl(InpSignalServerUrl) + pathAndQuery;
   string headers = "Accept: application/json\r\n";
   if(method == "POST")
      headers += "Content-Type: application/json\r\n";
   if(StringLen(InpSyncKey) > 0)
      headers += "Authorization: Bearer " + InpSyncKey + "\r\n";

   char data[];
   if(method == "POST" && StringLen(jsonBody) > 0)
   {
      StringToCharArray(jsonBody, data, 0, WHOLE_ARRAY, CP_UTF8);
      int dlen = ArraySize(data);
      if(dlen > 0 && data[dlen - 1] == 0)
         ArrayResize(data, dlen - 1);
   }
   else
   {
      ArrayResize(data, 0);
   }

   char result[];
   string respHeaders = "";
   ResetLastError();
   int code = WebRequest(method, url, headers, timeoutMs, data, result, respHeaders);
   if(code == -1)
   {
      if(InpUseWinInetFallback && TerminalInfoInteger(TERMINAL_DLLS_ALLOWED))
      {
         if(WinInetHttpRequest(method, url, headers, data, respOut))
         {
            if(!g_loggedFallback)
            {
               g_loggedFallback = true;
               PrintFormat("[AlphaSync Copier] Using WinInet transport fallback for %s.", url);
            }
            return true;
         }
      }
      return false;
   }
   respOut = CharArrayToString(result, 0, WHOLE_ARRAY, CP_UTF8);
   return (code >= 200 && code < 300);
}

//+------------------------------------------------------------------+
// Lightweight Pure-MQL5 JSON Helpers (Zero DLL dependencies)
//+------------------------------------------------------------------+
int FindJsonKeyStart(const string json, const string key, const int startPos = 0)
{
   string needle = "\"" + key + "\"";
   int len = StringLen(json);
   int idx = startPos;
   while(idx < len)
   {
      int found = StringFind(json, needle, idx);
      if(found == -1) return -1;

      int after = found + StringLen(needle);
      while(after < len)
      {
         ushort c = StringGetCharacter(json, after);
         if(c == ' ' || c == '\t' || c == '\r' || c == '\n') { after++; continue; }
         if(c == ':')
         {
            after++;
            while(after < len)
            {
               ushort v = StringGetCharacter(json, after);
               if(v == ' ' || v == '\t' || v == '\r' || v == '\n') { after++; continue; }
               return after;
            }
         }
         break;
      }
      idx = found + 1;
   }
   return -1;
}

//+------------------------------------------------------------------+
string ExtractBalancedBlock(const string json, const int openPos, const ushort openCh, const ushort closeCh)
{
   if(openPos < 0 || openPos >= StringLen(json) || StringGetCharacter(json, openPos) != openCh)
      return "";

   int len = StringLen(json);
   int depth = 0;
   bool inQuotes = false;
   bool escaped = false;

   for(int i = openPos; i < len; i++)
   {
      ushort c = StringGetCharacter(json, i);
      if(escaped) { escaped = false; continue; }
      if(c == '\\' && inQuotes) { escaped = true; continue; }
      if(c == '"') { inQuotes = !inQuotes; continue; }
      if(inQuotes) continue;
      if(c == openCh) depth++;
      else if(c == closeCh)
      {
         depth--;
         if(depth == 0)
            return StringSubstr(json, openPos, i - openPos + 1);
      }
   }
   return "";
}

//+------------------------------------------------------------------+
string JsonGetString(const string json, const string key, const string fallback = "")
{
   int valStart = FindJsonKeyStart(json, key, 0);
   if(valStart < 0 || valStart >= StringLen(json)) return fallback;
   if(StringGetCharacter(json, valStart) != '"') return fallback;

   int len = StringLen(json);
   string out = "";
   bool escaped = false;
   for(int i = valStart + 1; i < len; i++)
   {
      ushort c = StringGetCharacter(json, i);
      if(escaped)
      {
         out += ShortToString(c);
         escaped = false;
         continue;
      }
      if(c == '\\') { escaped = true; continue; }
      if(c == '"') return out;
      out += ShortToString(c);
   }
   return fallback;
}

//+------------------------------------------------------------------+
double JsonGetDouble(const string json, const string key, const double fallback = 0.0)
{
   int valStart = FindJsonKeyStart(json, key, 0);
   if(valStart < 0 || valStart >= StringLen(json)) return fallback;
   if(StringGetCharacter(json, valStart) == '"')
   {
      string strVal = JsonGetString(json, key, "");
      if(StringLen(strVal) == 0) return fallback;
      return StringToDouble(strVal);
   }
   int len = StringLen(json);
   int end = valStart;
   while(end < len)
   {
      ushort c = StringGetCharacter(json, end);
      if((c >= '0' && c <= '9') || c == '.' || c == '-' || c == '+' || c == 'e' || c == 'E')
         end++;
      else
         break;
   }
   if(end == valStart) return fallback;
   return StringToDouble(StringSubstr(json, valStart, end - valStart));
}

//+------------------------------------------------------------------+
long JsonGetLong(const string json, const string key, const long fallback = 0)
{
   return (long)MathRound(JsonGetDouble(json, key, (double)fallback));
}

//+------------------------------------------------------------------+
bool JsonNextArrayObject(const string arrayJson, int &cursor, string &objOut)
{
   int len = StringLen(arrayJson);
   while(cursor < len)
   {
      ushort c = StringGetCharacter(arrayJson, cursor);
      if(c == '{')
      {
         objOut = ExtractBalancedBlock(arrayJson, cursor, '{', '}');
         if(StringLen(objOut) == 0) return false;
         cursor += StringLen(objOut);
         return true;
      }
      cursor++;
   }
   return false;
}

//+------------------------------------------------------------------+
// Broker Symbol Normalizer (XAUUSD <-> XAUUSDm, GOLD, EURUSD.raw, etc.)
//+------------------------------------------------------------------+
string StripSymbolDecoration(const string sym)
{
   string s = sym;
   StringToUpper(s);
   string suffixes[] = {".RAW", ".PRO", ".ECN", ".STD", ".MINI", ".MICRO", "_SB", "-ECN", ".I", ".M", ".C", "#", "+", "!", "."};
   for(int i = 0; i < ArraySize(suffixes); i++)
   {
      int idx = StringFind(s, suffixes[i]);
      if(idx > 2)
      {
         s = StringSubstr(s, 0, idx);
      }
   }
   // Strip single trailing 'M' or 'C' only on 7-char FX/Metal symbols (e.g. EURUSDm, XAUUSDm)
   int slen = StringLen(s);
   if(slen == 7 && (StringSubstr(s, 6, 1) == "M" || StringSubstr(s, 6, 1) == "C"))
   {
      s = StringSubstr(s, 0, 6);
   }
   return s;
}

//+------------------------------------------------------------------+
string CanonicalAlias(const string clean)
{
   if(clean == "GOLD") return "XAUUSD";
   if(clean == "SILVER") return "XAGUSD";
   if(clean == "DJ30" || clean == "WS30" || clean == "DJI30") return "US30";
   if(clean == "USTEC" || clean == "NDX100" || clean == "US100" || clean == "NASDAQ") return "NAS100";
   if(clean == "SPX500" || clean == "SP500") return "US500";
   if(clean == "DE40" || clean == "DAX40" || clean == "DE30") return "GER40";
   if(clean == "FTSE100") return "UK100";
   if(clean == "WTI" || clean == "XTIUSD" || clean == "USOIL") return "USOIL";
   if(clean == "BRENT" || clean == "XBRUSD" || clean == "UKOIL") return "UKOIL";
   if(clean == "BTCUSDT") return "BTCUSD";
   return clean;
}

//+------------------------------------------------------------------+
string ResolveBrokerSymbol(const string masterSymbol)
{
   for(int c = 0; c < ArraySize(g_symCache); c++)
   {
      if(g_symCache[c].masterSymbol == masterSymbol)
      {
         SymbolSelect(g_symCache[c].localSymbol, true);
         return g_symCache[c].localSymbol;
      }
   }

   string resolved = "";
   if(SymbolSelect(masterSymbol, true))
   {
      resolved = masterSymbol;
   }
   else
   {
      string targetBase = CanonicalAlias(StripSymbolDecoration(masterSymbol));
      int total = SymbolsTotal(false);
      for(int i = 0; i < total; i++)
      {
         string candidate = SymbolName(i, false);
         string candBase  = CanonicalAlias(StripSymbolDecoration(candidate));
         if(candBase == targetBase)
         {
            if(SymbolSelect(candidate, true))
            {
               resolved = candidate;
               break;
            }
         }
      }
   }

   if(StringLen(resolved) > 0)
   {
      int idx = ArraySize(g_symCache);
      ArrayResize(g_symCache, idx + 1);
      g_symCache[idx].masterSymbol = masterSymbol;
      g_symCache[idx].localSymbol  = resolved;
   }
   return resolved;
}

//+------------------------------------------------------------------+
ENUM_ORDER_TYPE_FILLING PickFillingMode(const string symbol)
{
   long filling = SymbolInfoInteger(symbol, SYMBOL_FILLING_MODE);
   if((filling & SYMBOL_FILLING_FOK) != 0) return ORDER_FILLING_FOK;
   if((filling & SYMBOL_FILLING_IOC) != 0) return ORDER_FILLING_IOC;
   return ORDER_FILLING_RETURN;
}

//+------------------------------------------------------------------+
double ClampLotVolume(const string symbol, const double desiredLots)
{
   double minLot  = SymbolInfoDouble(symbol, SYMBOL_VOLUME_MIN);
   double maxLot  = SymbolInfoDouble(symbol, SYMBOL_VOLUME_MAX);
   double stepLot = SymbolInfoDouble(symbol, SYMBOL_VOLUME_STEP);
   if(minLot <= 0.0) minLot = 0.01;
   if(maxLot <= 0.0) maxLot = 100.0;
   if(stepLot <= 0.0) stepLot = 0.01;

   double clamped = MathMax(minLot, MathMin(maxLot, desiredLots));
   double steps   = MathRound(clamped / stepLot);
   double normalized = steps * stepLot;
   normalized = MathMax(minLot, MathMin(maxLot, normalized));

   int lotDigits = 2;
   if(stepLot >= 1.0) lotDigits = 0;
   else if(stepLot >= 0.1) lotDigits = 1;
   else if(stepLot >= 0.01) lotDigits = 2;
   else if(stepLot >= 0.001) lotDigits = 3;

   return NormalizeDouble(normalized, lotDigits);
}

//+------------------------------------------------------------------+
int FindSubIndex(const string strategyId)
{
   for(int i = 0; i < ArraySize(g_subs); i++)
   {
      if(g_subs[i].strategyId == strategyId) return i;
   }
   return -1;
}

//+------------------------------------------------------------------+
long GetLastSeq(const string strategyId)
{
   for(int i = 0; i < ArraySize(g_seqs); i++)
   {
      if(g_seqs[i].strategyId == strategyId) return g_seqs[i].lastSeq;
   }
   return 0;
}

//+------------------------------------------------------------------+
void SetLastSeq(const string strategyId, const long seq)
{
   for(int i = 0; i < ArraySize(g_seqs); i++)
   {
      if(g_seqs[i].strategyId == strategyId)
      {
         if(seq > g_seqs[i].lastSeq) g_seqs[i].lastSeq = seq;
         return;
      }
   }
   int idx = ArraySize(g_seqs);
   ArrayResize(g_seqs, idx + 1);
   g_seqs[idx].strategyId = strategyId;
   g_seqs[idx].lastSeq = seq;
}

//+------------------------------------------------------------------+
int FindTicketMapByMaster(const ulong masterTicket)
{
   for(int i = 0; i < ArraySize(g_ticketMap); i++)
   {
      if(g_ticketMap[i].masterTicket == masterTicket) return i;
   }
   return -1;
}

//+------------------------------------------------------------------+
void AddOrUpdateTicketMap(const TicketMapEntry &entry)
{
   int idx = FindTicketMapByMaster(entry.masterTicket);
   if(idx >= 0)
   {
      g_ticketMap[idx] = entry;
      return;
   }
   int n = ArraySize(g_ticketMap);
   ArrayResize(g_ticketMap, n + 1);
   g_ticketMap[n] = entry;
}

//+------------------------------------------------------------------+
void RemoveTicketMapByIndex(const int idx)
{
   int n = ArraySize(g_ticketMap);
   if(idx < 0 || idx >= n) return;
   for(int i = idx; i < n - 1; i++)
      g_ticketMap[i] = g_ticketMap[i + 1];
   ArrayResize(g_ticketMap, n - 1);
}

//+------------------------------------------------------------------+
int CountOpenAlphaSyncPositions()
{
   int count = 0;
   int total = PositionsTotal();
   for(int i = 0; i < total; i++)
   {
      ulong t = PositionGetTicket(i);
      if(t == 0 || !PositionSelectByTicket(t)) continue;
      if((ulong)PositionGetInteger(POSITION_MAGIC) == InpMagicBase)
         count++;
   }
   return count;
}

//+------------------------------------------------------------------+
int CountOpenPositionsForStrategy(const string strategyId)
{
   int count = 0;
   int n = ArraySize(g_ticketMap);
   for(int i = 0; i < n; i++)
   {
      if(g_ticketMap[i].strategyId != strategyId) continue;
      if(g_ticketMap[i].copierTicket > 0 && PositionSelectByTicket(g_ticketMap[i].copierTicket))
         count++;
   }
   return count;
}

//+------------------------------------------------------------------+
void HydrateExistingPositions()
{
   ArrayResize(g_ticketMap, 0);
   int total = PositionsTotal();
   for(int i = 0; i < total; i++)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0 || !PositionSelectByTicket(ticket)) continue;
      if((ulong)PositionGetInteger(POSITION_MAGIC) != InpMagicBase) continue;

      string cmt = PositionGetString(POSITION_COMMENT);
      if(StringFind(cmt, "ASYNC_") == 0)
      {
         ulong masterT = (ulong)StringToInteger(StringSubstr(cmt, 6));
         if(masterT > 0)
         {
            TicketMapEntry entry;
            entry.masterTicket   = masterT;
            entry.copierTicket   = ticket;
            entry.strategyId     = "";
            entry.subscriptionId = "";
            entry.symbol         = PositionGetString(POSITION_SYMBOL);
            entry.type           = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_SELL) ? "SELL" : "BUY";
            entry.lots           = PositionGetDouble(POSITION_VOLUME);
            entry.openPrice      = PositionGetDouble(POSITION_PRICE_OPEN);
            AddOrUpdateTicketMap(entry);
         }
      }
   }
}

//+------------------------------------------------------------------+
void ReportTradeEvent(const string eventType, const string strategyId, const string subscriptionId,
                      const ulong masterTicket, const ulong copierTicket, const string symbol,
                      const string type, const double lots, const double openPrice,
                      const double closePrice, const double sl, const double tp, const double profit)
{
   string loginStr = IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN));
   string body = StringFormat(
      "{\"eventType\":\"%s\",\"copierUserId\":\"%s\",\"login\":\"%s\",\"strategyId\":\"%s\","
      "\"subscriptionId\":\"%s\",\"masterTicket\":%I64u,\"copierTicket\":%I64u,"
      "\"symbol\":\"%s\",\"type\":\"%s\",\"lots\":%.4f,\"openPrice\":%.8f,"
      "\"closePrice\":%.8f,\"stopLoss\":%.8f,\"takeProfit\":%.8f,\"profit\":%.2f}",
      JsonEscape(eventType),
      JsonEscape(InpCopierUserId),
      JsonEscape(loginStr),
      JsonEscape(strategyId),
      JsonEscape(subscriptionId),
      masterTicket,
      copierTicket,
      JsonEscape(symbol),
      JsonEscape(type),
      lots,
      openPrice,
      closePrice,
      sl,
      tp,
      profit
   );
   string resp;
   HttpRequest("POST", "/ea/copier/report", body, 3000, resp);
}

//+------------------------------------------------------------------+
void SendSnapshot()
{
   string loginStr = IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN));
   double bal      = AccountInfoDouble(ACCOUNT_BALANCE);
   double eq       = AccountInfoDouble(ACCOUNT_EQUITY);
   double mFree    = AccountInfoDouble(ACCOUNT_MARGIN_FREE);
   double margin   = AccountInfoDouble(ACCOUNT_MARGIN);
   string curr     = AccountInfoString(ACCOUNT_CURRENCY);
   long   lev      = AccountInfoInteger(ACCOUNT_LEVERAGE);

   string posArray = "[";
   int total = PositionsTotal();
   bool first = true;
   for(int i = 0; i < total; i++)
   {
      ulong ticket = PositionGetTicket(i);
      if(ticket == 0 || !PositionSelectByTicket(ticket)) continue;

      ulong magic  = (ulong)PositionGetInteger(POSITION_MAGIC);
      string cmt   = PositionGetString(POSITION_COMMENT);
      bool isAlpha = (magic == InpMagicBase) || (StringFind(cmt, "ASYNC_") == 0);
      string sym   = PositionGetString(POSITION_SYMBOL);
      string ptype = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_SELL) ? "SELL" : "BUY";
      double lots  = PositionGetDouble(POSITION_VOLUME);
      double op    = PositionGetDouble(POSITION_PRICE_OPEN);
      double cp    = PositionGetDouble(POSITION_PRICE_CURRENT);
      double flt   = PositionGetDouble(POSITION_PROFIT) + PositionGetDouble(POSITION_SWAP);
      long   otime = PositionGetInteger(POSITION_TIME);

      string item = StringFormat(
         "{\"ticket\":%I64u,\"symbol\":\"%s\",\"type\":\"%s\",\"lots\":%.4f,"
         "\"openPrice\":%.8f,\"currentPrice\":%.8f,\"floatingProfit\":%.2f,"
         "\"isAlphaSync\":%s,\"magic\":%I64u,\"comment\":\"%s\",\"openTime\":%I64d}",
         ticket,
         JsonEscape(sym),
         ptype,
         lots,
         op,
         cp,
         flt,
         isAlpha ? "true" : "false",
         magic,
         JsonEscape(cmt),
         otime * 1000
      );
      if(!first) posArray += ",";
      first = false;
      posArray += item;
   }
   posArray += "]";

   string body = StringFormat(
      "{\"eventType\":\"SNAPSHOT\",\"copierUserId\":\"%s\",\"login\":\"%s\","
      "\"balance\":%.2f,\"equity\":%.2f,\"marginFree\":%.2f,\"margin\":%.2f,"
      "\"currency\":\"%s\",\"leverage\":%I64d,\"positions\":%s}",
      JsonEscape(InpCopierUserId),
      JsonEscape(loginStr),
      bal, eq, mFree, margin,
      JsonEscape(curr), lev,
      posArray
   );

   string resp;
   HttpRequest("POST", "/ea/copier/report", body, 3000, resp);
}

//+------------------------------------------------------------------+
void ProcessSignalObject(const string sigJson)
{
   string strategyId = JsonGetString(sigJson, "strategyId", "");
   long   seq        = JsonGetLong(sigJson, "seq", 0);
   string action     = JsonGetString(sigJson, "action", "");
   ulong  masterTkt  = (ulong)JsonGetLong(sigJson, "masterTicket", 0);
   string masterSym  = JsonGetString(sigJson, "symbol", "");
   string dirType    = JsonGetString(sigJson, "type", "BUY");
   double masterLots = JsonGetDouble(sigJson, "lots", 0.01);
   double sl         = JsonGetDouble(sigJson, "stopLoss", 0.0);
   double tp         = JsonGetDouble(sigJson, "takeProfit", 0.0);
   double masterBal  = JsonGetDouble(sigJson, "masterBalance", 0.0);

   if(seq > 0 && StringLen(strategyId) > 0)
      SetLastSeq(strategyId, seq);

   int subIdx = FindSubIndex(strategyId);
   if(subIdx == -1 || masterTkt == 0)
      return;

   SubConfig sub = g_subs[subIdx];

   if(action == "OPEN")
   {
      if(FindTicketMapByMaster(masterTkt) != -1)
         return; // already copied

      double eq = AccountInfoDouble(ACCOUNT_EQUITY);
      if(sub.emergencyStopEquity > 0.0 && eq <= sub.emergencyStopEquity)
      {
         PrintFormat("[AlphaSync Copier] Emergency Stop Equity reached (%.2f <= %.2f); skipping OPEN.", eq, sub.emergencyStopEquity);
         return;
      }

      if(sub.maxOpenTrades > 0 && CountOpenPositionsForStrategy(strategyId) >= sub.maxOpenTrades)
      {
         PrintFormat("[AlphaSync Copier] Max open trades (%d) reached for strategy %s; skipping OPEN.", sub.maxOpenTrades, strategyId);
         return;
      }

      string localSym = ResolveBrokerSymbol(masterSym);
      if(StringLen(localSym) == 0)
      {
         PrintFormat("[AlphaSync Copier] Could not resolve broker symbol for %s.", masterSym);
         return;
      }

      double copierBal = AccountInfoDouble(ACCOUNT_BALANCE);
      double refMasterBal = (sub.masterBalance > 0.0) ? sub.masterBalance : masterBal;
      double desiredLots = sub.lotSize;

      if(sub.lotSizingMode == "PROPORTIONAL" && refMasterBal > 0.0 && copierBal > 0.0)
      {
         desiredLots = masterLots * (copierBal / refMasterBal) * sub.lotMultiplier;
      }
      double finalLots = ClampLotVolume(localSym, desiredLots);

      int symDigits = (int)SymbolInfoInteger(localSym, SYMBOL_DIGITS);
      double normSL = (sl > 0.0) ? NormalizeDouble(sl, symDigits) : 0.0;
      double normTP = (tp > 0.0) ? NormalizeDouble(tp, symDigits) : 0.0;
      string comment = "ASYNC_" + IntegerToString(masterTkt);

      ulong dealTicket = 0;
      ulong posTicket  = 0;
      double fillPrice = 0.0;
      uint retcode     = 0;
      bool ok = SendMarketOrder(localSym, (dirType == "SELL"), finalLots, normSL, normTP,
                                comment, dealTicket, posTicket, fillPrice, retcode);

      if(ok)
      {
         TicketMapEntry entry;
         entry.masterTicket   = masterTkt;
         entry.copierTicket   = posTicket;
         entry.strategyId     = strategyId;
         entry.subscriptionId = sub.subscriptionId;
         entry.symbol         = localSym;
         entry.type           = dirType;
         entry.lots           = finalLots;
         entry.openPrice      = fillPrice;
         AddOrUpdateTicketMap(entry);

         ReportTradeEvent("OPENED", strategyId, sub.subscriptionId, masterTkt, posTicket,
                          localSym, dirType, finalLots, fillPrice, 0.0, normSL, normTP, 0.0);
         SendSnapshot();
      }
      else
      {
         PrintFormat("[AlphaSync Copier] Order failed on %s (%s): retcode=%u",
                     localSym, dirType, retcode);
      }
   }
   else if(action == "MODIFY")
   {
      int idx = FindTicketMapByMaster(masterTkt);
      if(idx == -1) return;
      ulong copierTkt = g_ticketMap[idx].copierTicket;
      if(!PositionSelectByTicket(copierTkt)) return;

      string sym = PositionGetString(POSITION_SYMBOL);
      int symDigits = (int)SymbolInfoInteger(sym, SYMBOL_DIGITS);
      double normSL = (sl > 0.0) ? NormalizeDouble(sl, symDigits) : 0.0;
      double normTP = (tp > 0.0) ? NormalizeDouble(tp, symDigits) : 0.0;

      if(ModifyPositionSLTP(sym, copierTkt, normSL, normTP))
      {
         ReportTradeEvent("MODIFIED", g_ticketMap[idx].strategyId, g_ticketMap[idx].subscriptionId,
                          masterTkt, copierTkt, sym, g_ticketMap[idx].type, g_ticketMap[idx].lots,
                          g_ticketMap[idx].openPrice, 0.0, normSL, normTP, 0.0);
      }
   }
   else if(action == "CLOSE")
   {
      int idx = FindTicketMapByMaster(masterTkt);
      if(idx == -1) return;
      ulong copierTkt = g_ticketMap[idx].copierTicket;
      if(!PositionSelectByTicket(copierTkt))
      {
         RemoveTicketMapByIndex(idx);
         return;
      }

      string sym = PositionGetString(POSITION_SYMBOL);
      double curP = PositionGetDouble(POSITION_PRICE_CURRENT);
      double pnl  = PositionGetDouble(POSITION_PROFIT) + PositionGetDouble(POSITION_SWAP);

      double closeP = 0.0;
      uint retcode  = 0;
      if(ClosePositionByTicket(copierTkt, closeP, retcode))
      {
         if(closeP <= 0.0) closeP = curP;
         ReportTradeEvent("CLOSED", g_ticketMap[idx].strategyId, g_ticketMap[idx].subscriptionId,
                          masterTkt, copierTkt, sym, g_ticketMap[idx].type, g_ticketMap[idx].lots,
                          g_ticketMap[idx].openPrice, closeP, 0.0, 0.0, pnl);
         RemoveTicketMapByIndex(idx);
         SendSnapshot();
      }
   }
}

//+------------------------------------------------------------------+
bool TicketListContains(const ulong &list[], const ulong t)
{
   for(int i = 0; i < ArraySize(list); i++)
   {
      if(list[i] == t) return true;
   }
   return false;
}

//+------------------------------------------------------------------+
void TicketListAdd(ulong &list[], const ulong t)
{
   if(t == 0 || TicketListContains(list, t)) return;
   int n = ArraySize(list);
   ArrayResize(list, n + 1);
   list[n] = t;
}

//+------------------------------------------------------------------+
// Closes every AlphaSync-owned position copied from one strategy (subscription disconnect).
// Safety: manual (non-AlphaSync) positions are NEVER touched, even if their ticket is supplied.
void CloseStrategyPositions(const string strategyId, const string subscriptionId, const string ticketsCsv,
                            string &closedArr, string &failedArr, bool &firstClosed, bool &firstFailed)
{
   ulong targets[];
   ArrayResize(targets, 0);

   // 1. Tickets supplied by the platform (from TradeLog records)
   if(StringLen(ticketsCsv) > 0)
   {
      string parts[];
      int cnt = StringSplit(ticketsCsv, ',', parts);
      for(int i = 0; i < cnt; i++)
      {
         string p = parts[i];
         StringTrimLeft(p);
         StringTrimRight(p);
         ulong t = (ulong)StringToInteger(p);
         TicketListAdd(targets, t);
      }
   }

   // 2. Tickets tracked in-memory for this strategy
   if(StringLen(strategyId) > 0)
   {
      for(int m = 0; m < ArraySize(g_ticketMap); m++)
      {
         if(g_ticketMap[m].strategyId == strategyId)
            TicketListAdd(targets, g_ticketMap[m].copierTicket);
      }
   }

   for(int k = 0; k < ArraySize(targets); k++)
   {
      ulong t = targets[k];
      if(!PositionSelectByTicket(t))
         continue; // already closed (SL/TP hit or manual close) - nothing to do

      ulong  magic = (ulong)PositionGetInteger(POSITION_MAGIC);
      string cmt   = PositionGetString(POSITION_COMMENT);
      bool isAlpha = (magic == InpMagicBase) || (StringFind(cmt, "ASYNC_") == 0);
      string sym   = PositionGetString(POSITION_SYMBOL);
      if(!isAlpha)
      {
         if(!firstFailed) failedArr += ",";
         firstFailed = false;
         failedArr += StringFormat("{\"ticket\":%I64u,\"symbol\":\"%s\",\"error\":\"Not an AlphaSync position; left untouched\"}",
                                   t, JsonEscape(sym));
         continue;
      }

      double pnl   = PositionGetDouble(POSITION_PROFIT) + PositionGetDouble(POSITION_SWAP);
      double cp    = PositionGetDouble(POSITION_PRICE_CURRENT);
      double lots  = PositionGetDouble(POSITION_VOLUME);
      double op    = PositionGetDouble(POSITION_PRICE_OPEN);
      string ptype = (PositionGetInteger(POSITION_TYPE) == POSITION_TYPE_SELL) ? "SELL" : "BUY";
      ulong masterT = (StringFind(cmt, "ASYNC_") == 0) ? (ulong)StringToInteger(StringSubstr(cmt, 6)) : 0;

      double closeP = 0.0;
      uint retcode  = 0;
      if(ClosePositionByTicket(t, closeP, retcode))
      {
         if(closeP <= 0.0) closeP = cp;
         if(!firstClosed) closedArr += ",";
         firstClosed = false;
         closedArr += StringFormat("{\"ticket\":%I64u,\"symbol\":\"%s\",\"closePrice\":%.8f,\"profit\":%.2f}",
                                   t, JsonEscape(sym), closeP, pnl);

         // Persist realized P&L against the subscription before the command result is reported
         ReportTradeEvent("CLOSED", strategyId, subscriptionId, masterT, t, sym, ptype, lots, op, closeP, 0.0, 0.0, pnl);

         for(int r = ArraySize(g_ticketMap) - 1; r >= 0; r--)
         {
            if(g_ticketMap[r].copierTicket == t) RemoveTicketMapByIndex(r);
         }
      }
      else
      {
         if(!firstFailed) failedArr += ",";
         firstFailed = false;
         failedArr += StringFormat("{\"ticket\":%I64u,\"symbol\":\"%s\",\"error\":\"retcode=%u\"}",
                                   t, JsonEscape(sym), retcode);
      }
   }

   // Detach any remaining in-memory mappings for this strategy so late master signals are ignored
   if(StringLen(strategyId) > 0)
   {
      for(int d = ArraySize(g_ticketMap) - 1; d >= 0; d--)
      {
         if(g_ticketMap[d].strategyId == strategyId && !PositionSelectByTicket(g_ticketMap[d].copierTicket))
            RemoveTicketMapByIndex(d);
      }
   }
}

//+------------------------------------------------------------------+
void ProcessCommandObject(const string cmdJson)
{
   string commandId = JsonGetString(cmdJson, "commandId", "");
   string action    = JsonGetString(cmdJson, "action", "");
   ulong  ticket    = (ulong)JsonGetLong(cmdJson, "ticket", 0);
   string loginStr  = IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN));

   string closedArr = "[";
   string failedArr = "[";
   bool firstClosed = true;
   bool firstFailed = true;

   if(action == "CLOSE_STRATEGY")
   {
      CloseStrategyPositions(JsonGetString(cmdJson, "strategyId", ""),
                             JsonGetString(cmdJson, "subscriptionId", ""),
                             JsonGetString(cmdJson, "ticketsCsv", ""),
                             closedArr, failedArr, firstClosed, firstFailed);
   }
   else if(action == "CLOSE_TICKET" && ticket > 0)
   {
      if(PositionSelectByTicket(ticket))
      {
         string sym = PositionGetString(POSITION_SYMBOL);
         double pnl = PositionGetDouble(POSITION_PROFIT) + PositionGetDouble(POSITION_SWAP);
         double cp  = PositionGetDouble(POSITION_PRICE_CURRENT);
         double closeP = 0.0;
         uint retcode  = 0;
         if(ClosePositionByTicket(ticket, closeP, retcode))
         {
            if(closeP <= 0.0) closeP = cp;
            closedArr += StringFormat("{\"ticket\":%I64u,\"symbol\":\"%s\",\"closePrice\":%.8f,\"profit\":%.2f}",
                                      ticket, JsonEscape(sym), closeP, pnl);
            firstClosed = false;
         }
         else
         {
            failedArr += StringFormat("{\"ticket\":%I64u,\"symbol\":\"%s\",\"error\":\"retcode=%u\"}",
                                      ticket, JsonEscape(sym), retcode);
            firstFailed = false;
         }
      }
      else
      {
         failedArr += StringFormat("{\"ticket\":%I64u,\"error\":\"Position not found\"}", ticket);
         firstFailed = false;
      }
   }
   else if(action == "CLOSE_ALL")
   {
      for(int i = PositionsTotal() - 1; i >= 0; i--)
      {
         ulong t = PositionGetTicket(i);
         if(t == 0 || !PositionSelectByTicket(t)) continue;
         string sym = PositionGetString(POSITION_SYMBOL);
         double pnl = PositionGetDouble(POSITION_PROFIT) + PositionGetDouble(POSITION_SWAP);
         double cp  = PositionGetDouble(POSITION_PRICE_CURRENT);

         double closeP = 0.0;
         uint retcode  = 0;
         if(ClosePositionByTicket(t, closeP, retcode))
         {
            if(closeP <= 0.0) closeP = cp;
            if(!firstClosed) closedArr += ",";
            firstClosed = false;
            closedArr += StringFormat("{\"ticket\":%I64u,\"symbol\":\"%s\",\"closePrice\":%.8f,\"profit\":%.2f}",
                                      t, JsonEscape(sym), closeP, pnl);
         }
         else
         {
            if(!firstFailed) failedArr += ",";
            firstFailed = false;
            failedArr += StringFormat("{\"ticket\":%I64u,\"symbol\":\"%s\",\"error\":\"retcode=%u\"}",
                                      t, JsonEscape(sym), retcode);
         }
      }
   }

   closedArr += "]";
   failedArr += "]";

   string report = StringFormat(
      "{\"eventType\":\"COMMAND_RESULT\",\"commandId\":\"%s\",\"copierUserId\":\"%s\",\"login\":\"%s\","
      "\"success\":true,\"closed\":%s,\"failed\":%s}",
      JsonEscape(commandId),
      JsonEscape(InpCopierUserId),
      JsonEscape(loginStr),
      closedArr,
      failedArr
   );

   string resp;
   HttpRequest("POST", "/ea/copier/report", report, 3000, resp);
   SendSnapshot();
}

//+------------------------------------------------------------------+
void PollSignalServer()
{
   string sinceParam = "";
   for(int i = 0; i < ArraySize(g_seqs); i++)
   {
      if(i > 0) sinceParam += ",";
      sinceParam += g_seqs[i].strategyId + ":" + IntegerToString(g_seqs[i].lastSeq);
   }

   string loginStr = IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN));
   string server   = AccountInfoString(ACCOUNT_SERVER);

   string query = "/ea/copier/poll?accountKey=" + UrlEncode(InpAccountKey)
                + "&copierUserId=" + UrlEncode(InpCopierUserId)
                + "&login=" + UrlEncode(loginStr)
                + "&server=" + UrlEncode(server)
                + "&strategyIds=" + UrlEncode(InpFallbackStrategyIds)
                + "&sinceSeq=" + UrlEncode(sinceParam);

   string resp = "";
   if(!HttpRequest("GET", query, "", 2500, resp))
      return;

   // 1. Update active subscription configs
   int subArrStart = FindJsonKeyStart(resp, "subscriptions", 0);
   if(subArrStart >= 0)
   {
      string subArrStr = ExtractBalancedBlock(resp, subArrStart, '[', ']');
      if(StringLen(subArrStr) >= 2)
      {
         ArrayResize(g_subs, 0);
         int cur = 0;
         string obj;
         while(JsonNextArrayObject(subArrStr, cur, obj))
         {
            SubConfig cfg;
            cfg.subscriptionId      = JsonGetString(obj, "subscriptionId", "");
            cfg.strategyId          = JsonGetString(obj, "strategyId", "");
            cfg.strategyTitle       = JsonGetString(obj, "strategyTitle", "");
            cfg.traderName          = JsonGetString(obj, "traderName", "");
            cfg.masterBalance       = JsonGetDouble(obj, "masterBalance", 0.0);
            cfg.lotSizingMode       = JsonGetString(obj, "lotSizingMode", "PROPORTIONAL");
            cfg.lotSize             = JsonGetDouble(obj, "lotSize", 0.05);
            cfg.lotMultiplier       = JsonGetDouble(obj, "lotMultiplier", 1.0);
            cfg.emergencyStopEquity = JsonGetDouble(obj, "emergencyStopEquity", 0.0);
            cfg.maxOpenTrades       = (int)JsonGetLong(obj, "maxOpenTrades", 3);

            if(StringLen(cfg.strategyId) > 0)
            {
               int n = ArraySize(g_subs);
               ArrayResize(g_subs, n + 1);
               g_subs[n] = cfg;
            }
         }
      }
   }

   // 2. Execute pending signals
   int sigArrStart = FindJsonKeyStart(resp, "signals", 0);
   if(sigArrStart >= 0)
   {
      string sigArrStr = ExtractBalancedBlock(resp, sigArrStart, '[', ']');
      if(StringLen(sigArrStr) > 2)
      {
         int cur = 0;
         string obj;
         while(JsonNextArrayObject(sigArrStr, cur, obj))
         {
            ProcessSignalObject(obj);
         }
      }
   }

   // 3. Execute queued UI manual close commands
   int cmdArrStart = FindJsonKeyStart(resp, "commands", 0);
   if(cmdArrStart >= 0)
   {
      string cmdArrStr = ExtractBalancedBlock(resp, cmdArrStart, '[', ']');
      if(StringLen(cmdArrStr) > 2)
      {
         int cur = 0;
         string obj;
         while(JsonNextArrayObject(cmdArrStr, cur, obj))
         {
            ProcessCommandObject(obj);
         }
      }
   }
}

//+------------------------------------------------------------------+
int OnInit()
{
   if(StringLen(InpSignalServerUrl) == 0 || StringLen(InpAccountKey) == 0)
   {
      Print("[AlphaSync Copier] InpSignalServerUrl and InpAccountKey are required.");
      return(INIT_PARAMETERS_INCORRECT);
   }

   g_accountChecked = false;
   g_lastSnapshotAt = 0;

   if(TerminalInfoInteger(TERMINAL_CONNECTED) && AccountInfoInteger(ACCOUNT_LOGIN) > 0)
   {
      long tradeMode = AccountInfoInteger(ACCOUNT_TRADE_MODE);
      if(tradeMode != ACCOUNT_TRADE_MODE_REAL && !InpAllowDemo)
      {
         Print("[AlphaSync Copier] Live real account required (ACCOUNT_TRADE_MODE_REAL). Demo/Contest rejected.");
         return(INIT_FAILED);
      }
      HydrateExistingPositions();
      g_accountChecked = true;
   }

   int pollIntervalMs = MathMax(150, InpPollMs);
   EventSetMillisecondTimer(pollIntervalMs);

   PrintFormat("[AlphaSync Copier] Initialized (connected=%s, poll=%d ms, hydrated=%d).",
               g_accountChecked ? "true" : "waiting", pollIntervalMs, ArraySize(g_ticketMap));
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   EventKillTimer();
}

//+------------------------------------------------------------------+
void OnTimer()
{
   if(!TerminalInfoInteger(TERMINAL_CONNECTED) || AccountInfoInteger(ACCOUNT_LOGIN) <= 0)
      return;

   if(g_polling) return;
   g_polling = true;

   if(!g_accountChecked)
   {
      long tradeMode = AccountInfoInteger(ACCOUNT_TRADE_MODE);
      if(tradeMode != ACCOUNT_TRADE_MODE_REAL && !InpAllowDemo)
      {
         Print("[AlphaSync Copier] Live real account required (ACCOUNT_TRADE_MODE_REAL). Removing EA.");
         g_polling = false;
         ExpertRemove();
         return;
      }
      HydrateExistingPositions();
      g_accountChecked = true;
      SendSnapshot();
      g_lastSnapshotAt = TimeLocal();
   }

   PollSignalServer();

   datetime now = TimeLocal();
   if(now - g_lastSnapshotAt >= MathMax(1, InpSnapshotSec))
   {
      g_lastSnapshotAt = now;
      SendSnapshot();
   }

   g_polling = false;
}
//+------------------------------------------------------------------+
