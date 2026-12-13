package ec.michelada.app.data

import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST

interface MicheladaApiService {
    @POST("api/auth/register")
    suspend fun register(@Body request: RegisterRequest): Response<Map<String, Any?>>

    @POST("api/auth/login")
    suspend fun login(@Body request: LoginRequest): Response<AuthResponse>

    @POST("api/demo/access")
    suspend fun demoAccess(@Body request: DemoAccessRequest): Response<AuthResponse>

    @POST("api/auth/logout")
    suspend fun logout(): Response<Unit>

    @GET("api/auth/me")
    suspend fun me(): Response<Map<String, Any?>>

    @GET("api/feed")
    suspend fun feed(): Response<FeedResponse>

    @POST("api/internet/redeem")
    suspend fun redeem(@Body request: RedeemRequest): Response<RedeemResponse>

    @GET("api/messages")
    suspend fun messages(): Response<MessagesResponse>

    @POST("api/messages")
    suspend fun sendMessage(@Body request: MessageRequest): Response<Map<String, Any?>>
}
