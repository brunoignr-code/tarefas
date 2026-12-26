package br.afazeres.app;

import android.Manifest;
import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

/**
 * Recebe do app web o código de uso único (afazeres://parear?c=…), troca pela chave de alarme
 * deste celular, pede as permissões do Android e busca a agenda. Sem tela própria: ao terminar,
 * volta para o app.
 */
public class PairActivity extends Activity {
    private static final int ASK_NOTIFICATIONS = 1;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Uri data = getIntent().getData();
        String code = data == null ? null : data.getQueryParameter("c");
        if (!Pairing.validCode(code)) {
            done("Código de alarmes inválido. Toque de novo em Ativar alarmes, no app.");
            return;
        }
        Alarms.ensureChannel(this);
        Alarms.IO.execute(() -> {
            try {
                Pairing.claim(this, code);
                runOnUiThread(this::askPermissions);
            } catch (Exception e) {
                runOnUiThread(() -> done("Não deu para ativar os alarmes: " + e.getMessage()));
            }
        });
    }

    private void askPermissions() {
        if (Pairing.needsNotificationPermission(this)) {
            requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, ASK_NOTIFICATIONS);
            return;
        }
        afterPermissions();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == ASK_NOTIFICATIONS) afterPermissions();
    }

    private void afterPermissions() {
        Pairing.askExactAlarms(this);
        Alarms.IO.execute(() -> {
            String text = Pairing.finish(getApplicationContext());
            runOnUiThread(() -> done(text));
        });
    }

    private void done(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
        finish();
    }
}
