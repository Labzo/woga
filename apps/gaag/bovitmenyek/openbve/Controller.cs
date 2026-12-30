// Gyors helyi vezérlő (minden képkockán fut). Nem függ az openBVE-től, így külön tesztelhető.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace Gaag.Obve
{
    public class StationInfo
    {
        public string Name; public double Stop, Fwd, Back, Departure, StopTime; public bool Left, Right, Stops;
    }
    public class SignalInfo { public int Aspect; public double Distance; }
    public class Output { public bool Active; public int Reverser, Power, Brake; public bool OpenLeft, OpenRight, Close; public string Phase; }

    public class Controller
    {
        // Tervezési lassulás (m/s²) és tartalék (m) a megállásokhoz.
        public const double PlanDecel = 0.6, FullServiceDecel = 1.0, SignalMargin = 8, VehicleMargin = 30;
        int powerNotches = 4, brakeNotches = 7, cars = 1;
        public bool Active;               // true: a Ga-Ag vezet; false: az ember
        public double TargetKmh = 40;     // utazósebesség (a Claude állítja)
        public bool AutoDepart = true;    // állomáson menetrend szerint magától indul
        public string Phase = "kezi";     // megy | ajto_nyitva | ajto_zar | var | allj | veszfek | kezi
        public string LastHumanNote = "";
        readonly HashSet<int> served = new HashSet<int>();
        List<SignalInfo> signals = new List<SignalInfo>();
        bool doorsOpen;
        double dwellUntil, now, loc, speed, preDist = double.PositiveInfinity;
        int nextIdx = -1;
        List<StationInfo> stations = new List<StationInfo>();
        Output last = new Output { Phase = "kezi" };

        public void Specs(int p, int b, int c) { powerNotches = Math.Max(1, p); brakeNotches = Math.Max(1, b); cars = c; }
        public void Signals(List<SignalInfo> s) { signals = s ?? new List<SignalInfo>(); }
        public void Doors(int state) { doorsOpen = state != 0; }

        /// Az ember megmozdította a kart: azonnal visszaadjuk neki a vezetést.
        public void HumanTouched()
        {
            if (!Active) return;
            Active = false; Phase = "kezi"; LastHumanNote = "Az ember átvette a vezetést (kar).";
        }

        public Output Step(double time, double location, double v, double precedingDistance, List<StationInfo> st)
        {
            now = time; loc = location; speed = v; preDist = precedingDistance; stations = st ?? new List<StationInfo>();
            var o = new Output { Active = Active, Reverser = 1, Phase = Phase };
            if (!Active) { o.Phase = "kezi"; return last = o; }

            nextIdx = NextStation();
            var s = nextIdx >= 0 ? stations[nextIdx] : null;
            double dStop = s != null ? s.Stop - loc : double.PositiveInfinity;

            // Állomási ciklus: megállt a megállási ponton → ajtó nyit → várakozás → ajtó zár → indulás.
            if (Phase == "megy" && s != null && Math.Abs(dStop) <= Math.Max(0.5, Math.Min(s.Fwd, s.Back) + 0.01) && v < 0.05)
            {
                if (s.Left || s.Right) { o.OpenLeft = s.Left; o.OpenRight = s.Right; }
                dwellUntil = Math.Max(now + s.StopTime, s.Departure > 0 ? s.Departure : 0);
                Phase = "ajto_nyitva";
            }
            else if (Phase == "ajto_nyitva" && now >= dwellUntil)
            {
                o.Close = true; Phase = "ajto_zar";
            }
            else if (Phase == "ajto_zar" && !doorsOpen)
            {
                if (s != null) served.Add(nextIdx);
                Phase = AutoDepart ? "megy" : "var";
                nextIdx = NextStation(); s = nextIdx >= 0 ? stations[nextIdx] : null;
                dStop = s != null ? s.Stop - loc : double.PositiveInfinity;
            }

            double vTarget;
            double dLimit = double.PositiveInfinity;
            if (Phase == "veszfek") { o.Power = 0; o.Brake = brakeNotches + 1; o.Phase = Phase; return last = o; }
            if (Phase == "megy")
            {
                dLimit = Math.Min(dStop - 0.3, Math.Min(RedSignalDistance() - SignalMargin, preDist - VehicleMargin));
                vTarget = Math.Min(TargetKmh / 3.6, Math.Sqrt(2 * PlanDecel * Math.Max(0, dLimit)));
            }
            else vTarget = 0; // ajtónyitás, várakozás, „állj”: álljon

            Drive(o, v, vTarget, dLimit);
            o.Phase = Phase;
            return last = o;
        }

        void Drive(Output o, double v, double vTarget, double dLimit)
        {
            double err = vTarget - v;
            if (vTarget < 0.1 && v < 0.3) { o.Power = 0; o.Brake = brakeNotches; return; } // állva tartás
            bool near = !double.IsInfinity(dLimit) && dLimit < 400;
            double need = near && v > vTarget ? (v * v - vTarget * vTarget) / (2 * Math.Max(dLimit, 0.5)) : 0;
            if (near && dLimit < 2 && v > 0) need = Math.Max(need, PlanDecel); // utolsó méterek: fékezzen meg
            if (err > 0.8 && need < 0.05) { o.Power = Clamp((int)Math.Ceiling(err / 1.5), 1, powerNotches); o.Brake = 0; return; }
            if (err < -0.5 || (need > 0.15 && dLimit < 150))
            {
                need = Math.Max(need, -err / 2);
                o.Power = 0;
                o.Brake = Clamp((int)Math.Ceiling(need / FullServiceDecel * brakeNotches), 1, brakeNotches);
                return;
            }
            o.Power = 0; o.Brake = 0; // gurulás
        }

        int NextStation()
        {
            for (int i = 0; i < stations.Count; i++)
            {
                var s = stations[i];
                if (!s.Stops || served.Contains(i)) continue;
                if (loc > s.Stop + s.Fwd + 5) { served.Add(i); continue; } // elhaladtunk mellette
                return i;
            }
            return -1;
        }

        double RedSignalDistance()
        {
            for (int i = 1; i < signals.Count; i++)
                if (signals[i].Aspect == 0 && signals[i].Distance > 0) return signals[i].Distance;
            return double.PositiveInfinity;
        }

        static int Clamp(int x, int lo, int hi) => x < lo ? lo : x > hi ? hi : x;

        public string Command(string json)
        {
            string cmd = Str(json, "cmd");
            double? kmh = Num(json, "kmh");
            bool? be = Bool(json, "be");
            switch (cmd)
            {
                case "atvesz":
                    Active = true; LastHumanNote = "";
                    if (Math.Abs(speed) < 0.05)
                    {
                        Phase = "var";
                        for (int i = 0; i < stations.Count; i++) if (Math.Abs(stations[i].Stop - loc) < 30) served.Add(i); // itt állunk: ezt már nem kell
                    }
                    else Phase = "megy";
                    break;
                case "atad": Active = false; Phase = "kezi"; break;
                case "cel":
                    if (kmh == null || kmh < 0 || kmh > 400) return Err("kmh 0–400 kell");
                    TargetKmh = kmh.Value; break;
                case "indulj":
                    if (!Active) return Err("előbb: atvesz");
                    if (doorsOpen) return Err("az ajtó nyitva");
                    Phase = "megy"; break;
                case "allj": if (!Active) return Err("előbb: atvesz"); Phase = "allj"; break;
                case "veszfek": Active = true; Phase = "veszfek"; break;
                case "auto_indulas": if (be == null) return Err("be: true/false kell"); AutoDepart = be.Value; break;
                default: return Err("ismeretlen parancs: " + cmd);
            }
            return StateJson();
        }

        static string Err(string m) => "{\"error\":" + Q(m) + "}";

        public string StateJson()
        {
            var ci = CultureInfo.InvariantCulture;
            var b = new StringBuilder("{");
            void F(string k, string v) { if (b.Length > 1) b.Append(','); b.Append(Q(k)).Append(':').Append(v); }
            string N(double x) => double.IsInfinity(x) || double.IsNaN(x) ? "null" : Math.Round(x, 1).ToString(ci);
            F("ido", Q(Clock(now)));
            F("vezet", Active ? "\"ga-ag\"" : "\"ember\"");
            F("fazis", Q(Phase));
            F("sebesseg_kmh", N(speed * 3.6));
            F("cel_kmh", N(TargetKmh));
            F("hely_m", N(loc));
            F("teljesitmeny", last.Power.ToString(ci));
            F("fek", last.Brake.ToString(ci));
            F("ajto_nyitva", doorsOpen ? "true" : "false");
            F("auto_indulas", AutoDepart ? "true" : "false");
            F("piros_jelzo_m", N(RedSignalDistance()));
            F("jelzok", "[" + string.Join(",", signals.GetRange(0, Math.Min(3, signals.Count)).ConvertAll(s => "{\"jelzes\":" + s.Aspect + ",\"tav_m\":" + N(s.Distance) + "}")) + "]");
            F("elol_jarmu_m", N(preDist));
            var s0 = nextIdx >= 0 && nextIdx < stations.Count ? stations[nextIdx] : null;
            F("kovetkezo_allomas", s0 == null ? "null" : "{\"nev\":" + Q(s0.Name) + ",\"tav_m\":" + N(s0.Stop - loc) + ",\"indulas\":" + Q(s0.Departure > 0 ? Clock(s0.Departure) : "") + "}");
            F("megjegyzes", Q(LastHumanNote));
            F("kocsik", cars.ToString(ci));
            return b.Append('}').ToString();
        }

        static string Clock(double t)
        {
            if (t < 0) t = 0;
            var x = (long)t; return $"{x / 3600 % 24:00}:{x / 60 % 60:00}:{x % 60:00}";
        }

        static string Q(string s)
        {
            var b = new StringBuilder("\"");
            foreach (var c in s ?? "")
            {
                if (c == '"' || c == '\\') b.Append('\\').Append(c);
                else if (c < 0x20) b.Append("\\u").Append(((int)c).ToString("x4"));
                else b.Append(c);
            }
            return b.Append('"').ToString();
        }
        static string Str(string j, string k) { var m = Regex.Match(j ?? "", "\"" + k + "\"\\s*:\\s*\"([^\"]*)\""); return m.Success ? m.Groups[1].Value : ""; }
        static double? Num(string j, string k) { var m = Regex.Match(j ?? "", "\"" + k + "\"\\s*:\\s*(-?[0-9.]+)"); return m.Success && double.TryParse(m.Groups[1].Value, NumberStyles.Float, CultureInfo.InvariantCulture, out var v) ? v : (double?)null; }
        static bool? Bool(string j, string k) { var m = Regex.Match(j ?? "", "\"" + k + "\"\\s*:\\s*(true|false)"); return m.Success ? m.Groups[1].Value == "true" : (bool?)null; }
    }
}
