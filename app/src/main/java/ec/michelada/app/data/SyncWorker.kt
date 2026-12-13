package ec.michelada.app.data

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters

class FeedSyncWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val session = SessionStore(applicationContext)
        val repository = MicheladaRepository(
            api = ApiFactory(session).create(),
            database = MicheladaDatabase.get(applicationContext),
            sessionStore = session,
        )
        return if (repository.syncFeed().isSuccess) Result.success() else Result.retry()
    }
}
