package ec.michelada.app.data

import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

class MicheladaRepository(
    private val api: MicheladaApiService,
    private val database: MicheladaDatabase,
    private val sessionStore: SessionStore,
) {
    val businesses: Flow<List<BusinessEntity>> = database.feedDao().observeBusinesses()
    val stories: Flow<List<StoryEntity>> = database.feedDao().observeStories()
    val plans: Flow<List<PlanEntity>> = database.feedDao().observePlans()

    suspend fun login(email: String, password: String, deviceId: String): Result<ApiUser> = runCatching {
        val response = api.login(LoginRequest(email, password, deviceId))
        if (!response.isSuccessful || response.body() == null) error("No se pudo iniciar sesión")
        val body = response.body()!!
        sessionStore.saveToken(body.token)
        body.user
    }

    suspend fun register(name: String, email: String, password: String): Result<Unit> = runCatching {
        val response = api.register(RegisterRequest(name, email, password, acceptedLegal = true))
        if (!response.isSuccessful) error("No se pudo crear la cuenta")
    }

    suspend fun demoAccess(role: String): Result<ApiUser> = runCatching {
        val response = api.demoAccess(DemoAccessRequest(role))
        if (!response.isSuccessful || response.body() == null) error("El acceso demo está desactivado")
        val body = response.body()!!
        sessionStore.saveToken(body.token)
        body.user
    }

    suspend fun logout() {
        runCatching { api.logout() }
        sessionStore.clear()
    }

    suspend fun syncFeed(): Result<Unit> = runCatching {
        val response = api.feed()
        if (!response.isSuccessful || response.body() == null) error("No se pudo sincronizar la revista")
        val feed = response.body()!!
        val timestamp = System.currentTimeMillis()
        database.feedDao().replaceBusinesses(feed.businesses.map { it.toEntity(timestamp) })
        database.feedDao().replaceStories(feed.stories.map { it.toEntity(timestamp) })
        database.feedDao().replacePlans(feed.plans.map { it.toEntity(timestamp) })
    }
}

private fun ApiBusiness.toEntity(timestamp: Long) = BusinessEntity(id, name, category, detail, color, action, title, description, address, rating, photoUrl, videoUrl, timestamp)
private fun ApiStory.toEntity(timestamp: Long) = StoryEntity(id, businessId, name, text, expiresAt, timestamp)
private fun ApiPlan.toEntity(timestamp: Long) = PlanEntity(id, name, priceUsdCents, durationHours, megabytes, timestamp)
