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

@Database(entities = [BusinessEntity::class, StoryEntity::class, PlanEntity::class], version = 2, exportSchema = false)
abstract class MicheladaDatabase : RoomDatabase() {
    abstract fun feedDao(): FeedDao

    companion object {
        @Volatile private var instance: MicheladaDatabase? = null

        private val migration1to2 = object : androidx.room.migration.Migration(1, 2) {
            override fun migrate(database: androidx.sqlite.db.SupportSQLiteDatabase) {
                database.execSQL("ALTER TABLE cached_businesses ADD COLUMN title TEXT")
                database.execSQL("ALTER TABLE cached_businesses ADD COLUMN description TEXT")
                database.execSQL("ALTER TABLE cached_businesses ADD COLUMN address TEXT")
                database.execSQL("ALTER TABLE cached_businesses ADD COLUMN rating REAL")
                database.execSQL("ALTER TABLE cached_businesses ADD COLUMN photoUrl TEXT")
                database.execSQL("ALTER TABLE cached_businesses ADD COLUMN videoUrl TEXT")
            }
        }

        fun get(context: Context): MicheladaDatabase = instance ?: synchronized(this) {
            instance ?: Room.databaseBuilder(context, MicheladaDatabase::class.java, "michelada.db")
                .addMigrations(migration1to2)
                .build().also { instance = it }
        }
    }
}
