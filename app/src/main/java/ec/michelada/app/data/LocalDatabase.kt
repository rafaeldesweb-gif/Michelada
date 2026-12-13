package ec.michelada.app.data

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

@Dao
interface FeedDao {
    @Query("SELECT * FROM cached_businesses ORDER BY name")
    fun observeBusinesses(): Flow<List<BusinessEntity>>

    @Query("SELECT * FROM cached_stories WHERE expiresAt > datetime('now') ORDER BY expiresAt")
    fun observeStories(): Flow<List<StoryEntity>>

    @Query("SELECT * FROM cached_plans ORDER BY priceUsdCents")
    fun observePlans(): Flow<List<PlanEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun replaceBusinesses(items: List<BusinessEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun replaceStories(items: List<StoryEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun replacePlans(items: List<PlanEntity>)
}

@Database(entities = [BusinessEntity::class, StoryEntity::class, PlanEntity::class], version = 1, exportSchema = false)
abstract class MicheladaDatabase : RoomDatabase() {
    abstract fun feedDao(): FeedDao

    companion object {
        @Volatile private var instance: MicheladaDatabase? = null

        fun get(context: Context): MicheladaDatabase = instance ?: synchronized(this) {
            instance ?: Room.databaseBuilder(context, MicheladaDatabase::class.java, "michelada.db").build().also { instance = it }
        }
    }
}
