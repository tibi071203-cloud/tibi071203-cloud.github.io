// Napi Hírek – kezdőképernyő-widget az Android-apphoz.
// A bubblewrap által generált projektbe (build-android) beleírja a widget kódját.
// Használat: node widget.js <owner> <repo>   (a build-android mappa mellől)
'use strict';
const fs = require('fs'), path = require('path');
const [owner, repo] = process.argv.slice(2);
const ROOT = 'build-android/app/src/main';
const pkg = JSON.parse(fs.readFileSync('build-android/twa-manifest.json', 'utf8')).packageId;
const RAW = 'https://raw.githubusercontent.com/' + owner + '/' + repo + '/arfolyam/';
const w = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };

w(ROOT + '/java/' + pkg.replace(/\./g, '/') + '/HirWidget.java', `package ${pkg};

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class HirWidget extends AppWidgetProvider {
    static final String RAW = "${RAW}";
    static final String REFRESH = "${pkg}.WIDGET_REFRESH";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) { frissit(ctx); }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        if (REFRESH.equals(intent.getAction())) frissit(ctx);
    }

    void frissit(final Context ctx) {
        final PendingResult pr = goAsync();
        new Thread(new Runnable() {
            public void run() {
                try { rajzol(ctx); } catch (Throwable t) { /* hálózati hiba: marad a régi tartalom */ }
                finally { pr.finish(); }
            }
        }).start();
    }

    static String letolt(String u) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(u + "?t=" + System.currentTimeMillis()).openConnection();
        c.setConnectTimeout(8000); c.setReadTimeout(8000);
        BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"));
        StringBuilder sb = new StringBuilder(); String l;
        while ((l = r.readLine()) != null) sb.append(l).append('\\n');
        r.close(); c.disconnect();
        return sb.toString();
    }

    static String szam(double v, int tized) {
        return String.format(Locale.forLanguageTag("hu-HU"), "%,." + tized + "f", v).replace('\\u00a0', ' ');
    }

    static String arfolyam(JSONArray q, String nev, String rovid, int tized) {
        for (int i = 0; i < q.length(); i++) {
            JSONObject o = q.optJSONObject(i);
            if (o == null || !nev.equals(o.optString("name"))) continue;
            if (o.isNull("price")) return "";
            double chg = o.optDouble("chg", 0);
            String nyil = chg > 0.05 ? "▲" : chg < -0.05 ? "▼" : "•";
            return rovid + " " + szam(o.optDouble("price"), tized) + " " + nyil + szam(Math.abs(chg), 1) + "%";
        }
        return "";
    }

    static void rajzol(Context ctx) throws Exception {
        JSONArray q = new JSONObject(letolt(RAW + "quotes.json")).optJSONArray("quotes");
        JSONArray h = new JSONObject(letolt(RAW + "hirek.json")).optJSONArray("items");
        List<String> piac = new ArrayList<String>();
        if (q != null) {
            String[][] kell = { { "EUR/HUF", "€", "2" }, { "BUX", "BUX", "0" }, { "Bitcoin", "₿", "0" } };
            for (String[] k : kell) { String s = arfolyam(q, k[0], k[1], Integer.parseInt(k[2])); if (s.length() > 0) piac.add(s); }
        }
        String[] cim = { "", "", "" };
        if (h != null) for (int i = 0, n = 0; i < h.length() && n < 3; i++) {
            JSONObject o = h.optJSONObject(i); if (o == null) continue;
            String t = o.optString("title", "").trim(); if (t.length() == 0) continue;
            cim[n++] = "• " + t;
        }
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, HirWidget.class));
        for (int id : ids) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.hir_widget);
            v.setTextViewText(R.id.w_ido, new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date()));
            v.setTextViewText(R.id.w_piac, android.text.TextUtils.join("   ", piac));
            v.setTextViewText(R.id.w_h1, cim[0]);
            v.setTextViewText(R.id.w_h2, cim[1]);
            v.setTextViewText(R.id.w_h3, cim[2]);
            Intent nyit = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
            if (nyit != null) v.setOnClickPendingIntent(R.id.w_root, PendingIntent.getActivity(ctx, 0, nyit, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            Intent fr = new Intent(ctx, HirWidget.class).setAction(REFRESH);
            v.setOnClickPendingIntent(R.id.w_frissit, PendingIntent.getBroadcast(ctx, 1, fr, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            mgr.updateAppWidget(id, v);
        }
    }
}
`);

const tv = (id, size, color, extra = '') => `    <TextView android:id="@+id/${id}" android:layout_width="match_parent" android:layout_height="wrap_content" android:textSize="${size}sp" android:textColor="${color}" ${extra.includes('maxLines') ? '' : 'android:maxLines="2" '}android:ellipsize="end" ${extra}/>\n`;
w(ROOT + '/res/layout/hir_widget.xml', `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/w_root" android:layout_width="match_parent" android:layout_height="match_parent"
    android:orientation="vertical" android:padding="12dp" android:background="@drawable/hir_widget_bg">
    <LinearLayout android:layout_width="match_parent" android:layout_height="wrap_content" android:orientation="horizontal">
        <TextView android:layout_width="0dp" android:layout_weight="1" android:layout_height="wrap_content" android:text="📰 Napi Hírek" android:textSize="14sp" android:textStyle="bold" android:textColor="#FFFFFF"/>
        <TextView android:id="@+id/w_ido" android:layout_width="wrap_content" android:layout_height="wrap_content" android:textSize="12sp" android:textColor="#9FB3C8"/>
        <TextView android:id="@+id/w_frissit" android:layout_width="wrap_content" android:layout_height="wrap_content" android:text="  ⟳" android:textSize="16sp" android:textColor="#FFFFFF" android:paddingStart="6dp"/>
    </LinearLayout>
${tv('w_piac', 12.5, '#7CC4FF', 'android:layout_marginTop="4dp" android:maxLines="1" android:textStyle="bold"')}${tv('w_h1', 13, '#FFFFFF', 'android:layout_marginTop="6dp" android:text="Betöltés…"')}${tv('w_h2', 13, '#E6EDF3', 'android:layout_marginTop="4dp"')}${tv('w_h3', 13, '#E6EDF3', 'android:layout_marginTop="4dp"')}</LinearLayout>
`);
w(ROOT + '/res/drawable/hir_widget_bg.xml', `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#E6101826"/>
    <corners android:radius="18dp"/>
</shape>
`);
w(ROOT + '/res/xml/hir_widget_info.xml', `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp" android:minHeight="110dp"
    android:targetCellWidth="4" android:targetCellHeight="2"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/hir_widget"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"/>
`);

const mf = ROOT + '/AndroidManifest.xml';
let m = fs.readFileSync(mf, 'utf8');
if (!m.includes('HirWidget')) {
  if (!m.includes('android.permission.INTERNET')) m = m.replace(/<application/, '<uses-permission android:name="android.permission.INTERNET"/>\n    <application');
  m = m.replace(/<\/application>/, `    <receiver android:name="${pkg}.HirWidget" android:exported="false" android:label="Napi Hírek">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE"/>
                <action android:name="${pkg}.WIDGET_REFRESH"/>
            </intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/hir_widget_info"/>
        </receiver>
    </application>`);
  fs.writeFileSync(mf, m);
}
console.log('Widget hozzáadva:', pkg);
