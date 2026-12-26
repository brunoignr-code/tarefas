package br.afazeres.app;

import android.content.Context;
import android.util.Log;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

/**
 * Sinal vazio do servidor: a agenda mudou, ou venceu um lembrete que não tem alarme aqui. Nos dois
 * casos, busca a agenda, que traz os alarmes novos, o que já foi resolvido e o que faltou mostrar.
 */
public class ReservaService extends FirebaseMessagingService {
    /** O Android dá cerca de 10 segundos para tratar cada mensagem. */
    private static final int TIMEOUT = 8000;

    @Override
    public void onMessageReceived(RemoteMessage message) {
        update();
    }

    /** O Firebase descartou sinais guardados (celular muito tempo desligado). */
    @Override
    public void onDeletedMessages() {
        update();
    }

    /** O código deste celular, na ativação e sempre que mudar. */
    @Override
    public void onRegistered(String fid) {
        Context app = getApplicationContext();
        if (!Alarms.paired(app) || fid.equals(Alarms.prefs(app).getString("fid", null))) return;
        Alarms.prefs(app).edit().putString("fid", fid).apply();
        update();
    }

    private void update() {
        Context app = getApplicationContext();
        if (!Alarms.paired(app)) return;
        try {
            Alarms.refresh(app, TIMEOUT);
        } catch (Exception e) {
            Log.w(Alarms.TAG, "Sinal recebido, mas a agenda não veio; tenta de novo com internet", e);
            RefreshJob.runSoon(app);
        }
    }
}
