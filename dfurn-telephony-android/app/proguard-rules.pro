# Keep D'furn app models, Room entities, and Firebase services
-keep class com.dfurn.telephony.** { *; }
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn javax.annotation.**
-keepclassmembers class * extends androidx.room.RoomDatabase {
    <init>();
}
