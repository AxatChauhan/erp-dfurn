package com.dfurn.telephony.data.local

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase

@Entity(tableName = "leads_cache")
data class LeadEntity(
    @PrimaryKey val id: String,
    val sortOrder: Int,
    val payloadJson: String,
    val updatedAtMs: Long
)

@Entity(tableName = "pending_mutations")
data class PendingMutationEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val type: String, // STATUS_UPDATE, ADD_NOTE, TOGGLE_DNC
    val leadId: String,
    val payloadJson: String,
    val createdAtMs: Long = System.currentTimeMillis(),
    val attempts: Int = 0
)

@Dao
interface LeadDao {
    @Query("SELECT * FROM leads_cache ORDER BY sortOrder ASC")
    suspend fun getAllOrdered(): List<LeadEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<LeadEntity>)

    @Query("DELETE FROM leads_cache")
    suspend fun clearAll()
}

@Dao
interface PendingMutationDao {
    @Query("SELECT * FROM pending_mutations ORDER BY createdAtMs ASC, id ASC")
    suspend fun getPending(): List<PendingMutationEntity>

    @Query("SELECT COUNT(*) FROM pending_mutations")
    suspend fun countPending(): Int

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun enqueue(item: PendingMutationEntity): Long

    @Query("DELETE FROM pending_mutations WHERE id = :id")
    suspend fun deleteById(id: Long)

    @Query("UPDATE pending_mutations SET attempts = attempts + 1 WHERE id = :id")
    suspend fun incrementAttempts(id: Long)

    @Query("DELETE FROM pending_mutations")
    suspend fun clearAll()
}

@Database(
    entities = [LeadEntity::class, PendingMutationEntity::class],
    version = 1,
    exportSchema = false
)
abstract class DfurnDatabase : RoomDatabase() {
    abstract fun leadDao(): LeadDao
    abstract fun pendingMutationDao(): PendingMutationDao

    companion object {
        @Volatile
        private var INSTANCE: DfurnDatabase? = null

        fun getInstance(context: Context): DfurnDatabase {
            INSTANCE?.let { return it }
            synchronized(this) {
                INSTANCE?.let { return it }
                val db = Room.databaseBuilder(
                    context.applicationContext,
                    DfurnDatabase::class.java,
                    "dfurn_field_db"
                ).fallbackToDestructiveMigration().build()
                INSTANCE = db
                return db
            }
        }
    }
}
