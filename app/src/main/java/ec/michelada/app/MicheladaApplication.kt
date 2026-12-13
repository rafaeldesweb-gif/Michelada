package ec.michelada.app

import android.app.Application
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import ec.michelada.app.data.ApiFactory
import ec.michelada.app.data.FeedSyncWorker
import ec.michelada.app.data.MicheladaDatabase
import ec.michelada.app.data.MicheladaRepository
import ec.michelada.app.data.SessionStore
import java.util.concurrent.TimeUnit

class MicheladaApplication : Application() {
    lateinit var repository: MicheladaRepository

    override fun onCreate() {
        super.onCreate()
        val sessionStore = SessionStore(this)
        repository = MicheladaRepository(ApiFactory(sessionStore).create(), MicheladaDatabase.get(this), sessionStore)
        WorkManager.getInstance(this).enqueue(OneTimeWorkRequestBuilder<FeedSyncWorker>().build())
        val request = PeriodicWorkRequestBuilder<FeedSyncWorker>(15, TimeUnit.MINUTES)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(this).enqueueUniquePeriodicWork("michelada-feed-sync", ExistingPeriodicWorkPolicy.KEEP, request)
    }
}
