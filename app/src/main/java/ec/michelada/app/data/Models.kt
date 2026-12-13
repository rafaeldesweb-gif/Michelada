package ec.michelada.app.data

import androidx.room.Entity
import androidx.room.PrimaryKey

data class ApiUser(val id: String, val name: String, val email: String, val role: String, val acceptedLegalAt: String?, val createdAt: String?)
data class AuthResponse(val token: String, val user: ApiUser, val expiresAt: String)
data class RegisterRequest(val name: String, val email: String, val password: String, val acceptedLegal: Boolean)
data class LoginRequest(val email: String, val password: String, val deviceId: String)
data class DemoAccessRequest(val role: String)
data class ApiBusiness(
    val id: String,
    val name: String,
    val category: String,
    val detail: String,
    val color: String,
    val action: String,
    val title: String? = null,
    val description: String? = null,
    val address: String? = null,
    val latitude: Double? = null,
    val longitude: Double? = null,
    val phone: String? = null,
    val hours: String? = null,
    val priceRange: String? = null,
    val rating: Double? = null,
    val photoUrl: String? = null,
    val videoUrl: String? = null,
)
data class ApiStory(val id: String, val businessId: String, val name: String, val text: String, val expiresAt: String)
data class ApiPlan(val id: String, val name: String, val priceUsdCents: Int, val durationHours: Int?, val megabytes: Long?)
data class FeedResponse(val businesses: List<ApiBusiness>, val stories: List<ApiStory>, val plans: List<ApiPlan>)
data class RedeemRequest(val code: String)
data class MessageRequest(val recipientId: String, val body: String)
data class ApiMessage(val id: String, val senderId: String, val recipientId: String, val body: String, val createdAt: String)
data class MessagesResponse(val messages: List<ApiMessage>)
data class RedeemResponse(val activation: Map<String, Any?>)

@Entity(tableName = "cached_businesses")
data class BusinessEntity(
    @PrimaryKey val id: String,
    val name: String,
    val category: String,
    val detail: String,
    val color: String,
    val action: String,
    val title: String?,
    val description: String?,
    val address: String?,
    val rating: Double?,
    val photoUrl: String?,
    val videoUrl: String?,
    val syncedAt: Long,
)

@Entity(tableName = "cached_stories")
data class StoryEntity(
    @PrimaryKey val id: String,
    val businessId: String,
    val name: String,
    val text: String,
    val expiresAt: String,
    val syncedAt: Long,
)

@Entity(tableName = "cached_plans")
data class PlanEntity(
    @PrimaryKey val id: String,
    val name: String,
    val priceUsdCents: Int,
    val durationHours: Int?,
    val megabytes: Long?,
    val syncedAt: Long,
)
