package br.afazeres.app;

import android.content.Context;
import android.util.Log;

import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;

/**
 * Reserva dos alarmes pelo Firebase. O registro só existe enquanto os alarmes estão ativados: sair da
 * conta ou desativá-los o apaga aqui e no servidor. O código deste celular chega (e muda) pelo
 * ReservaService. Sem google-services.json na compilação, ou sem o Google Play no celular, nada disto
 * funciona e os alarmes seguem como sempre.
 */
final class Reserva {
    private Reserva() {}

    /** Um pedido depois do outro: um "apagar" atrasado não desfaz o registro novo. */
    private static Task<Void> last = Tasks.forResult(null);

    private static boolean available(Context c) {
        return !FirebaseApp.getApps(c.getApplicationContext()).isEmpty();
    }

    static synchronized void start(Context c) {
        if (!available(c)) return;
        last = last.continueWithTask(done -> {
            if (!Alarms.paired(c)) return Tasks.<Void>forResult(null);
            FirebaseMessaging.getInstance().setAutoInitEnabled(true);
            return FirebaseMessaging.getInstance().register();
        }).addOnFailureListener(e -> Log.w(Alarms.TAG, "Reserva não registrada; os alarmes seguem sem ela", e));
    }

    static synchronized void stop(Context c) {
        if (!available(c)) return;
        last = last.continueWithTask(done -> {
            if (Alarms.paired(c)) return Tasks.<Void>forResult(null); // Reativado enquanto esperava.
            FirebaseMessaging.getInstance().setAutoInitEnabled(false);
            return FirebaseMessaging.getInstance().unregister();
        }).addOnFailureListener(e -> Log.w(Alarms.TAG, "Registro da reserva não apagado; o servidor já não o usa", e));
    }
}
