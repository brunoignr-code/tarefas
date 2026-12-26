package br.afazeres.app;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import org.json.JSONObject;

/** Ativação dos alarmes, igual nos dois apps: pela PairActivity (link do Chrome) ou pela tela própria. */
final class Pairing {
    private Pairing() {}

    static boolean validCode(String code) {
        return code != null && code.matches("[0-9a-f]{32}");
    }

    /** Troca o código de uso único pela chave de alarme deste celular. Usa a rede: fora da linha principal. */
    static void claim(Context c, String code) throws Exception {
        JSONObject body = new JSONObject().put("code", code).put("name", deviceName());
        JSONObject res = Net.post("/alarms/claim", body, null, 15000);
        Alarms.saveToken(c.getApplicationContext(), res.getString("token"));
    }

    private static String deviceName() {
        String model = Build.MODEL == null ? "Android" : Build.MODEL;
        String maker = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER;
        return model.toLowerCase(java.util.Locale.ROOT).startsWith(maker.toLowerCase(java.util.Locale.ROOT)) ? model : (maker + " " + model).trim();
    }

    static boolean needsNotificationPermission(Context c) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED;
    }

    /** Android 12: alarme exato precisa ser liberado na tela "Alarmes e lembretes" (do 13 em diante, vem liberado). */
    static void askExactAlarms(Activity activity) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || Alarms.canExact(activity)) return;
        try {
            activity.startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + activity.getPackageName())));
        } catch (Exception ignored) {
            // Celular sem essa tela: segue com o alarme comum.
        }
    }

    /** Busca a agenda e diz, em palavras, como ficou. Usa a rede: fora da linha principal. */
    static String finish(Context c) {
        RefreshJob.schedulePeriodic(c);
        Reserva.start(c);
        try {
            if (!Alarms.refresh(c)) return "Os alarmes não foram ativados. Tente de novo pelo app.";
            if (!Alarms.canNotify(c)) return "Alarmes ativados, mas as notificações do Afazeres estão desligadas no Android.";
            return "Alarmes ativados neste celular.";
        } catch (Exception e) {
            return "Alarmes ativados. A agenda vem quando houver internet.";
        }
    }
}
