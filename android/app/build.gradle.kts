import java.util.Properties

plugins {
    id("com.android.application")
}

// A chave de assinatura fica FORA do repositório (padrão: C:\Python - local\chaves-android).
// O SHA-256 dela está em brunoignr-code.github.io/.well-known/assetlinks.json:
// trocar a chave quebra a verificação e obriga a reinstalar o app.
val chavesArquivo = file(
    System.getenv("AFAZERES_CHAVES") ?: "${rootDir}/../../chaves-android/afazeres.properties"
)
val chaves = Properties().apply { if (chavesArquivo.exists()) chavesArquivo.inputStream().use { load(it) } }

// Firebase, só no app "proprio" (reserva dos alarmes). O arquivo também fica FORA do repositório, ao lado
// das chaves. Sem o plugin do Google, para o app atual não mudar: os quatro valores viram textos do app.
// Sem o arquivo, o app compila e funciona sem a reserva.
val firebaseArquivo = File(chavesArquivo.parentFile, "google-services.json")
val firebase: Map<String, String> = if (!firebaseArquivo.exists()) emptyMap() else {
    val json = groovy.json.JsonSlurper().parse(firebaseArquivo) as Map<*, *>
    val projeto = json["project_info"] as Map<*, *>
    val app = (json["client"] as List<*>).map { it as Map<*, *> }.firstOrNull {
        ((it["client_info"] as Map<*, *>)["android_client_info"] as Map<*, *>)["package_name"] == "br.afazeres.teste"
    } ?: error("google-services.json não tem o app br.afazeres.teste")
    mapOf(
        "google_app_id" to (app["client_info"] as Map<*, *>)["mobilesdk_app_id"].toString(),
        "google_api_key" to ((app["api_key"] as List<*>).first() as Map<*, *>)["current_key"].toString(),
        "project_id" to projeto["project_id"].toString(),
        "gcm_defaultSenderId" to projeto["project_number"].toString(),
    )
}

android {
    namespace = "br.afazeres.app"
    compileSdk = 36

    defaultConfig {
        minSdk = 29
        targetSdk = 36
        // v30: servidor dos alarmes nativos (pareamento, agenda e botões da notificação).
        buildConfigField("String", "ALARM_SERVER", "\"https://tarefas-sync.brunoignr-code.workers.dev\"")
    }

    // Dois apps no mesmo projeto, com os alarmes em comum (src/main). Cada um tem o próprio nome de
    // pacote: ficam lado a lado no celular, sem dividir dados, alarmes nem links.
    flavorDimensions += "casca"
    productFlavors {
        // O app de sempre: o site dentro do Chrome (TWA).
        create("atual") {
            dimension = "casca"
            applicationId = "br.afazeres.app"
            versionCode = 7
            versionName = "1.6"
            buildConfigField("boolean", "TELA_PROPRIA", "false")
        }
        // "Afazeres Teste" (sprint 2): o site em uma WebView do próprio app, sem o Chrome.
        create("proprio") {
            dimension = "casca"
            applicationId = "br.afazeres.teste"
            versionCode = 2
            versionName = "2.0-teste2"
            buildConfigField("boolean", "TELA_PROPRIA", "true")
            firebase.forEach { (nome, valor) -> resValue("string", nome, valor) }
            if (firebase.isEmpty()) logger.warn("Afazeres Teste sem Firebase: falta $firebaseArquivo")
        }
    }

    buildFeatures {
        buildConfig = true
        resValues = true
    }

    signingConfigs {
        create("release") {
            if (chavesArquivo.exists()) {
                storeFile = File(chavesArquivo.parentFile, chaves.getProperty("storeFile"))
                storePassword = chaves.getProperty("storePassword")
                keyAlias = chaves.getProperty("keyAlias")
                keyPassword = chaves.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
        debug {
            // O debug também usa a chave oficial, para a verificação do domínio funcionar.
            if (chavesArquivo.exists()) signingConfig = signingConfigs.getByName("release")
            // No emulador, os alarmes conversam com um servidor falso no PC (10.0.2.2 = o PC), nunca com a conta real.
            buildConfigField("String", "ALARM_SERVER", "\"http://10.0.2.2:8790\"")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    "atualImplementation"("com.google.androidbrowserhelper:androidbrowserhelper:2.6.2")
    "proprioImplementation"("androidx.webkit:webkit:1.14.0")
    "proprioImplementation"("com.google.firebase:firebase-messaging:26.0.3")
}
