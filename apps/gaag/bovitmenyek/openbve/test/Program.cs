// Egyszerű vonatmodell a vezérlő próbájához: piros jelző, állomás, ajtó, indulás, emberi átvétel.
using System;
using System.Collections.Generic;
using Gaag.Obve;

static class P
{
    static int fails;
    static void Ok(bool c, string m) { Console.WriteLine((c ? "ok   " : "HIBA ") + m); if (!c) fails++; }
    static int Main()
    {
        var c = new Controller(); c.Specs(5, 8, 4);
        var st = new List<StationInfo> {
            new StationInfo { Name = "Indulo", Stop = 0, Fwd = 5, Back = 5, StopTime = 20, Stops = true, Left = true },
            new StationInfo { Name = "Cel", Stop = 1500, Fwd = 3, Back = 3, StopTime = 20, Departure = 0, Stops = true, Right = true },
        };
        double t = 8 * 3600, x = 0, v = 0, dt = 0.05; 
        c.Step(t, x, v, double.PositiveInfinity, st);
        c.Command("{\"cmd\":\"atvesz\"}"); c.Command("{\"cmd\":\"cel\",\"kmh\":60}"); c.Command("{\"cmd\":\"indulj\"}");
        double minGapToRed = 1e9, vmax = 0; bool stoppedAtRed = false, opened = false, closed = false, departed = false; double stopX = double.NaN;
        for (int k = 0; k < 20000; k++)
        {
            t += dt;
            bool red = t < 8 * 3600 + 90;
            c.Signals(new List<SignalInfo> { new SignalInfo { Aspect = 2, Distance = -10 }, new SignalInfo { Aspect = red ? 0 : 2, Distance = 600 - x } });
            var o = c.Step(t, x, v, double.PositiveInfinity, st);
            double a = (o.Brake > 8 ? -1.4 : o.Brake > 0 ? -1.0 * o.Brake / 8 : 0.18 * o.Power) - (v > 0 ? 0.02 : 0);
            v = Math.Max(0, v + a * dt); x += v * dt; vmax = Math.Max(vmax, v);
            if (x < 600) minGapToRed = Math.Min(minGapToRed, red ? 600 - x : 1e9);
            if (red && v < 0.01 && x > 400 && x < 600) stoppedAtRed = true;
            if (o.OpenRight) { opened = true; c.Doors(2); stopX = x; }
            if (o.Close) { closed = true; c.Doors(0); }
            if (closed && x > 1510) { departed = true; break; }
        }
        Ok(stoppedAtRed && minGapToRed > 0, $"megállt a piros előtt (tartalék {minGapToRed:0.0} m)");
        Ok(vmax * 3.6 <= 62, $"nem lépte túl a 60 km/h-t (max {vmax * 3.6:0.0})");
        Ok(opened && Math.Abs(stopX - 1500) <= 3, $"az állomáson a megállási ponton állt meg ({stopX:0.00} m), jobb ajtó nyílt");
        Ok(closed && departed, "ajtó zárt, menetrend szerint továbbindult");
        c.HumanTouched();
        Ok(!c.Active && c.StateJson().Contains("\"vezet\":\"ember\""), "emberi kar-mozdítás → visszaadja a vezetést");
        var e = new Controller(); e.Command("{\"cmd\":\"veszfek\"}");
        Ok(e.Step(0, 0, 10, double.PositiveInfinity, new List<StationInfo>()).Brake == 8, "vészfék = fékfokozatok+1 (alap 7+1)");
        Ok(e.Command("{\"cmd\":\"cel\",\"kmh\":999}").Contains("error"), "hibás célsebesség elutasítva");
        Console.WriteLine(c.StateJson());
        return fails == 0 ? 0 : 1;
    }
}
