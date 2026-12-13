package ec.michelada.app.data

import android.content.Context
import ec.michelada.app.BuildConfig
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory

private val Context.sessionDataStore by preferencesDataStore(name = "michelada_session")

class SessionStore(private val context: Context) {
    private val tokenKey = stringPreferencesKey("access_token")

    val token = context.sessionDataStore.data.map { it[tokenKey] }

    suspend fun saveToken(value: String) {
        context.sessionDataStore.edit { it[tokenKey] = value }
    }

    suspend fun clear() {
        context.sessionDataStore.edit { it.remove(tokenKey) }
    }
}

class ApiFactory(private val sessionStore: SessionStore) {
    fun create(): MicheladaApiService {
        val auth = Interceptor { chain ->
            val token = kotlinx.coroutines.runBlocking { sessionStore.token.first() }
            val request = chain.request().newBuilder().apply { if (!token.isNullOrBlank()) addHeader("Authorization", "Bearer $token") }.build()
            chain.proceed(request)
        }
        val logging = HttpLoggingInterceptor().apply { level = HttpLoggingInterceptor.Level.BASIC }
        val client = OkHttpClient.Builder().addInterceptor(auth).addInterceptor(logging).build()
        return Retrofit.Builder()
            .baseUrl(BuildConfig.API_BASE_URL)
            .client(client)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(MicheladaApiService::class.java)
    }
}
