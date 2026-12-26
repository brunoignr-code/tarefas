package br.afazeres.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.service.notification.StatusBarNotification;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JsResult;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;

import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Tela própria (sprint 2): mostra o site em uma WebView do app, com os dados guardados aqui e não no
 * Chrome, e faz o que o Chrome fazia (voltar, compartilhar, atalhos, exportar, importar, perguntas).
 *
 * A conversa com o site é por mensagens JSON (js/native.js), no objeto AfazeresAndroid, que a WebView
 * só entrega a páginas do endereço do site. Qualquer outro endereço abre no navegador.
 */
public class TelaActivity extends Activity {
    private static final String BRIDGE = "AfazeresAndroid";
    /** Continua a conta das versões que o site conhece (o APK 1.6 é o 16). */
    private static final int VERSION = 21;
    private static final String ASKED = "pediuNotificacao";
    private static final int ASK_FOR_PAIRING = 1;
    private static final int ASK_FOR_SITE = 2;
    private static final int PICK_FILE = 3;
    private static final int SAVE_FILE = 4;
    private static final long BACK_WAIT = 700;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private Uri site;
    private LinearLayout root;
    private View topBar;
    private View bottomBar;
    private WebView web;
    private View notice;

    /** Para falar com o site; existe depois que ele se apresenta ("hello"). */
    private JavaScriptReplyProxy page;
    private final List<JSONObject> waiting = new ArrayList<>();
    private ValueCallback<Uri[]> filePicked;
    // Pedido do site à espera de uma resposta da pessoa (permissão, arquivo).
    private int pairingId;
    private int permissionId;
    private int exportId;
    private int backId;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        site = Uri.parse(getString(R.string.launchUrl));
        buildScreen();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            showNotice(getString(R.string.semWebView), null);
            return;
        }
        WebViewCompat.addWebMessageListener(web, BRIDGE, Collections.singleton(site.getScheme() + "://" + site.getHost()), this::onSiteMessage);
        // Aberto de novo pelos Recentes, o Android repete o pedido antigo: não compartilha nem age outra vez.
        boolean repeated = saved != null || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        String start = site.toString();
        if (!repeated) {
            Uri data = getIntent().getData();
            if (insideSite(data)) start = data.toString();
            else receive(getIntent());
        }
        web.loadUrl(start);
    }

    /* ---------- Tela ---------- */

    private void buildScreen() {
        FrameLayout frame = new FrameLayout(this);
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        topBar = new View(this);
        bottomBar = new View(this);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fundoTela));
        root.addView(topBar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        root.addView(bottomBar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));
        frame.addView(root, match());
        setContentView(frame);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        // O tamanho da letra é escolhido no app (Config. › Aparência), como no Chrome.
        settings.setTextZoom(100);
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Questions());
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);

        // Do Android 15 em diante o app ocupa a tela toda: as faixas de cima e de baixo (e o teclado) são reservadas aqui.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            getWindow().setStatusBarColor(Color.TRANSPARENT);
            getWindow().setNavigationBarColor(Color.TRANSPARENT);
            getWindow().setNavigationBarContrastEnforced(false);
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                Insets keyboard = insets.getInsets(WindowInsets.Type.ime());
                view.setPadding(bars.left, 0, bars.right, 0);
                setHeight(topBar, bars.top);
                setHeight(bottomBar, Math.max(bars.bottom, keyboard.bottom));
                return WindowInsets.CONSUMED;
            });
        }
        int background = getColor(R.color.fundoTela);
        paintBars(Alarms.prefs(this).getInt("cor.topo", background), Alarms.prefs(this).getInt("cor.base", background));
    }

    private static FrameLayout.LayoutParams match() {
        return new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
    }

    private static void setHeight(View view, int height) {
        ViewGroup.LayoutParams params = view.getLayoutParams();
        if (params.height == height) return;
        params.height = height;
        view.setLayoutParams(params);
    }

    /** Faixas do Android nas cores da tela do site, com os ícones claros ou escuros conforme o fundo. */
    private void paintBars(int top, int bottom) {
        topBar.setBackgroundColor(top);
        bottomBar.setBackgroundColor(bottom);
        ((View) root.getParent()).setBackgroundColor(bottom);
        boolean lightTop = Color.luminance(top) > 0.4f;
        boolean lightBottom = Color.luminance(bottom) > 0.4f;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars == null) return;
            int status = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS;
            int navigation = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            bars.setSystemBarsAppearance((lightTop ? status : 0) | (lightBottom ? navigation : 0), status | navigation);
        } else {
            getWindow().setStatusBarColor(top);
            getWindow().setNavigationBarColor(bottom);
            getWindow().getDecorView().setSystemUiVisibility((lightTop ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : 0)
                    | (lightBottom ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0));
        }
    }

    /** Recado que cobre a tela quando o site não abre. */
    private void showNotice(String text, Runnable retry) {
        hideNotice();
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(getColor(R.color.fundoTela));
        box.setClickable(true);
        int space = Math.round(32 * getResources().getDisplayMetrics().density);
        box.setPadding(space, space, space, space);
        TextView message = new TextView(this);
        message.setText(text);
        message.setTextSize(17);
        message.setGravity(Gravity.CENTER);
        message.setTextColor(getColor(R.color.textoTela));
        box.addView(message);
        if (retry != null) {
            Button button = new Button(this);
            button.setText(R.string.tentarDeNovo);
            button.setAllCaps(false);
            button.setOnClickListener(view -> retry.run());
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            params.topMargin = space;
            box.addView(button, params);
        }
        notice = box;
        ((ViewGroup) root.getParent()).addView(box, match());
    }

    private void hideNotice() {
        if (notice == null) return;
        ((ViewGroup) notice.getParent()).removeView(notice);
        notice = null;
    }

    /* ---------- Endereços ---------- */

    /** É uma página do próprio app? Outros sites, e outras páginas do mesmo endereço, não são. */
    private boolean insideSite(Uri uri) {
        return uri != null && uri.isHierarchical() && site.getScheme().equals(uri.getScheme())
                && site.getAuthority().equals(uri.getAuthority())
                && uri.getPath() != null && uri.getPath().startsWith(site.getPath());
    }

    private final class Pages extends WebViewClient {
        private boolean failed;

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (!request.isForMainFrame() || insideSite(uri)) return false;
            String scheme = String.valueOf(uri.getScheme());
            if (scheme.equals("https") || scheme.equals("http") || scheme.equals("mailto") || scheme.equals("tel")) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (RuntimeException e) {
                    Log.w(Alarms.TAG, "Nenhum app abre este link", e);
                }
            }
            return true; // intent:, file: e o resto não abrem nada.
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) fail();
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (request.isForMainFrame()) fail();
        }

        private void fail() {
            failed = true;
            showNotice(getString(R.string.semSite), () -> {
                failed = false;
                web.loadUrl(site.toString());
            });
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            if (!failed) hideNotice();
        }

        /** O Android fechou a página para liberar memória: abre a tela de novo (os dados estão salvos). */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            page = null;
            recreate();
            return true;
        }
    }

    /* ---------- Perguntas e arquivos ---------- */

    private final class Questions extends WebChromeClient {
        private boolean ask(String message, JsResult result, boolean choice) {
            if (isFinishing() || isDestroyed()) {
                result.cancel();
                return true;
            }
            AlertDialog.Builder box = new AlertDialog.Builder(TelaActivity.this)
                    .setMessage(message)
                    .setPositiveButton(android.R.string.ok, (dialog, which) -> result.confirm())
                    .setOnCancelListener(dialog -> result.cancel());
            if (choice) box.setNegativeButton(android.R.string.cancel, (dialog, which) -> result.cancel());
            box.show();
            return true;
        }

        @Override
        public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
            return ask(message, result, true);
        }

        @Override
        public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
            return ask(message, result, false);
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (filePicked != null) filePicked.onReceiveValue(null);
            filePicked = callback;
            // Qualquer tipo: muitos celulares não reconhecem .json, e o arquivo ficaria apagado na lista.
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            try {
                startActivityForResult(intent, PICK_FILE);
                return true;
            } catch (RuntimeException e) {
                filePicked = null;
                return false;
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        Uri uri = resultCode == RESULT_OK && data != null ? data.getData() : null;
        if (requestCode == PICK_FILE && filePicked != null) {
            filePicked.onReceiveValue(uri == null ? null : new Uri[] { uri });
            filePicked = null;
        } else if (requestCode == SAVE_FILE) {
            saveExport(uri);
        }
    }

    private File exportFile() {
        return new File(getCacheDir(), "exportar.json");
    }

    /** Guarda o backup de lado e pergunta onde salvar. */
    private void export(int id, String name, String text) {
        exportId = id;
        Alarms.IO.execute(() -> {
            try {
                Files.write(exportFile().toPath(), text.getBytes(StandardCharsets.UTF_8));
                runOnUiThread(() -> {
                    try {
                        startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                                .setType("application/json").putExtra(Intent.EXTRA_TITLE, name), SAVE_FILE);
                    } catch (RuntimeException e) {
                        reply(exportId, "error", "Este celular não abriu a tela de salvar arquivos.");
                    }
                });
            } catch (IOException e) {
                runOnUiThread(() -> reply(exportId, "error", "Não deu para preparar o arquivo."));
            }
        });
    }

    private void saveExport(Uri uri) {
        if (uri == null) {
            exportFile().delete();
            reply(exportId, "saved", false);
            return;
        }
        Alarms.IO.execute(() -> {
            boolean ok = false;
            try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                if (out != null) {
                    Files.copy(exportFile().toPath(), out);
                    ok = true;
                }
            } catch (IOException | RuntimeException e) {
                Log.w(Alarms.TAG, "Backup não salvo", e);
            }
            exportFile().delete();
            boolean saved = ok;
            runOnUiThread(() -> {
                if (saved) reply(exportId, "saved", true);
                else reply(exportId, "error", "Não deu para salvar o arquivo.");
            });
        });
    }

    /* ---------- Voltar ---------- */

    /** Antes do Android 13. Do 13 em diante, quem chama é o OnBackInvokedDispatcher (onCreate). */
    @Override
    @SuppressWarnings("deprecation")
    @android.annotation.SuppressLint("GestureBackNavigation")
    public void onBackPressed() {
        goBack();
    }

    /** O site fecha o que estiver aberto por cima; se não houver nada (ou ele não responder), volta uma tela. */
    private void goBack() {
        if (page == null || notice != null) {
            leavePage();
            return;
        }
        int id = ++backId;
        post(message("back", "id", id));
        handler.postDelayed(() -> { if (backId == id) backAnswered(id, false); }, BACK_WAIT);
    }

    private void backAnswered(int id, boolean handled) {
        if (id != backId) return;
        backId++; // Cada voltar vale uma resposta só.
        if (!handled) leavePage();
    }

    private void leavePage() {
        if (notice == null && web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    /* ---------- Compartilhar, atalhos e notificações ---------- */

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        receive(intent);
    }

    /** Pedido que chega com o app já aberto (ou um compartilhamento): vai por mensagem, sem recarregar o site. */
    private void receive(Intent intent) {
        if (Intent.ACTION_SEND.equals(intent.getAction())) {
            String title = intent.getStringExtra(Intent.EXTRA_SUBJECT);
            CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (title == null && text == null) return;
            send(message("share", "title", title == null ? "" : title, "text", text == null ? "" : text.toString()));
            return;
        }
        Uri data = intent.getData();
        if (!insideSite(data)) return;
        if (data.getQueryParameter("novo") != null) send(message("new"));
        else if (data.getEncodedFragment() != null) send(message("open", "hash", "#" + data.getEncodedFragment()));
    }

    /* ---------- Conversa com o site ---------- */

    private void onSiteMessage(WebView view, WebMessageCompat message, Uri origin, boolean mainFrame, JavaScriptReplyProxy proxy) {
        // A WebView já confere o endereço; aqui, também a pasta do app e que não é uma página embutida.
        if (!mainFrame || view.getUrl() == null || !insideSite(Uri.parse(view.getUrl()))) return;
        if (message.getType() != WebMessageCompat.TYPE_STRING || message.getData() == null) return;
        try {
            JSONObject request = new JSONObject(message.getData());
            handle(request, request.optString("type"), request.optInt("id"), proxy);
        } catch (JSONException | RuntimeException e) {
            Log.w(Alarms.TAG, "Pedido do site não atendido", e);
        }
    }

    private void handle(JSONObject request, String type, int id, JavaScriptReplyProxy proxy) throws JSONException {
        switch (type) {
            case "hello":
                page = proxy;
                hideNotice();
                post(info().put("type", "reply").put("id", id));
                for (JSONObject event : waiting) post(event);
                waiting.clear();
                break;
            case "back":
                backAnswered(id, request.optBoolean("handled"));
                break;
            case "bars":
                int top = Color.parseColor(request.getString("top"));
                int bottom = Color.parseColor(request.getString("bottom"));
                Alarms.prefs(this).edit().putInt("cor.topo", top).putInt("cor.base", bottom).apply();
                paintBars(top, bottom);
                break;
            case "pair":
                pair(id, request.optString("code"));
                break;
            case "unpair":
                Alarms.unpair(getApplicationContext());
                post(info());
                break;
            case "signal":
                Alarms.handleSignal(this, request.toString());
                break;
            case "notify":
                show(request.getJSONObject("item").put("noButtons", !Alarms.paired(this)));
                reply(id, "ok", true);
                break;
            case "tray":
                reply(id, "items", tray());
                break;
            case "cancel":
                cancel(request.getJSONArray("tags"));
                break;
            case "permission":
                if (Pairing.needsNotificationPermission(this)) {
                    permissionId = id;
                    askNotifications(ASK_FOR_SITE);
                } else {
                    reply(id, "permission", permission());
                }
                break;
            case "exact":
                Pairing.askExactAlarms(this);
                break;
            case "settings":
                startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
                break;
            case "export":
                export(id, request.getString("name"), request.getString("text"));
                break;
            case "copy":
                getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Afazeres", request.getString("text")));
                reply(id, "ok", true);
                break;
            default:
                Log.w(Alarms.TAG, "Pedido desconhecido do site: " + type);
        }
    }

    /** O que o site precisa saber deste app e deste celular. */
    private JSONObject info() {
        boolean dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        return message("info", "version", VERSION, "app", getString(R.string.launcherName),
                "model", Build.MODEL == null ? "" : Build.MODEL, "permission", permission(), "dark", dark,
                "alarms", Alarms.paired(this), "exact", Alarms.canExact(this));
    }

    /** {type: …, chave: valor…} */
    private static JSONObject message(String type, Object... pairs) {
        JSONObject json = new JSONObject();
        try {
            json.put("type", type);
            for (int i = 0; i + 1 < pairs.length; i += 2) json.put((String) pairs[i], pairs[i + 1]);
        } catch (JSONException e) {
            throw new IllegalArgumentException(e);
        }
        return json;
    }

    private void reply(int id, String key, Object value) {
        post(message("reply", "id", id, key, value));
    }

    private void post(JSONObject json) {
        if (page != null) page.postMessage(json.toString());
    }

    /** Aviso ao site; se ele ainda está abrindo, espera ele se apresentar. */
    private void send(JSONObject event) {
        if (page == null) waiting.add(event);
        else post(event);
    }

    /* ---------- Alarmes e notificações ---------- */

    private void pair(int id, String code) {
        if (!Pairing.validCode(code)) {
            reply(id, "message", "Código de alarmes inválido. Toque de novo em Ativar.");
            return;
        }
        pairingId = id;
        Alarms.ensureChannel(this);
        Alarms.IO.execute(() -> {
            try {
                Pairing.claim(this, code);
                runOnUiThread(() -> {
                    if (Pairing.needsNotificationPermission(this)) askNotifications(ASK_FOR_PAIRING);
                    else finishPairing();
                });
            } catch (Exception e) {
                runOnUiThread(() -> reply(id, "message", "Não deu para ativar os alarmes: " + e.getMessage()));
            }
        });
    }

    private void finishPairing() {
        Pairing.askExactAlarms(this);
        int id = pairingId;
        Alarms.IO.execute(() -> {
            String text = Pairing.finish(getApplicationContext());
            runOnUiThread(() -> {
                post(info());
                reply(id, "message", text);
            });
        });
    }

    private void askNotifications(int requestCode) {
        Alarms.prefs(this).edit().putBoolean(ASKED, true).apply();
        requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, requestCode);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == ASK_FOR_PAIRING) finishPairing();
        else if (requestCode == ASK_FOR_SITE) reply(permissionId, "permission", permission());
    }

    /** Como a permissão do navegador: "granted", "default" (dá para pedir) ou "denied" (só nas configurações do Android). */
    private String permission() {
        if (Alarms.canNotify(this)) return "granted";
        boolean canAsk = Pairing.needsNotificationPermission(this)
                && (!Alarms.prefs(this).getBoolean(ASKED, false) || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS));
        return canAsk ? "default" : "denied";
    }

    /**
     * Lembrete mostrado pelo site (o que ainda não sincronizou). Usa a mesma chave do servidor, para o
     * alarme e a reserva não o repetirem depois. O devolvido ao painel e o de teste aparecem sempre.
     */
    private void show(JSONObject item) throws JSONException {
        String key = item.optString("key");
        if (key.startsWith("site|") && !item.optString("taskId").isEmpty() && !item.optBoolean(Alarms.RESTORED)) {
            Alarms.showOnce(this, item.put("key", key.substring("site|".length())));
        } else {
            Alarms.show(this, item);
        }
    }

    /** Permissão mudada nas configurações do Android: o servidor precisa saber quem depende da reserva. */
    private void noticePermissions() {
        String now = Alarms.canNotify(this) + "|" + Alarms.canExact(this);
        if (!Alarms.paired(this) || now.equals(Alarms.prefs(this).getString("permissoes", null))) return;
        Alarms.IO.execute(() -> {
            try {
                if (Alarms.refresh(getApplicationContext())) Alarms.prefs(this).edit().putString("permissoes", now).apply();
            } catch (Exception e) {
                RefreshJob.runSoon(getApplicationContext());
            }
        });
    }

    /** Os lembretes que estão no painel de notificações. */
    private JSONArray tray() throws JSONException {
        JSONArray items = new JSONArray();
        for (StatusBarNotification shown : getSystemService(NotificationManager.class).getActiveNotifications()) {
            if (shown.getTag() == null || shown.getId() != 1) continue;
            items.put(new JSONObject().put("tag", shown.getTag())
                    .put(Alarms.RESTORED, shown.getNotification().extras.getBoolean(Alarms.RESTORED)));
        }
        return items;
    }

    private void cancel(JSONArray tags) {
        NotificationManager manager = getSystemService(NotificationManager.class);
        for (int i = 0; i < tags.length(); i++) manager.cancel(tags.optString(i), 1);
    }

    /* ---------- Vida da tela ---------- */

    @Override
    protected void onResume() {
        super.onResume();
        post(info()); // A permissão pode ter mudado nas configurações do Android.
        noticePermissions();
        if (Alarms.paired(this)) Reserva.start(this);
    }

    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        post(info()); // Modo claro ou escuro do celular.
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        page = null;
        if (filePicked != null) filePicked.onReceiveValue(null);
        ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }
}
