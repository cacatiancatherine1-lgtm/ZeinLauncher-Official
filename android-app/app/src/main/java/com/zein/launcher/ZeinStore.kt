package com.zein.launcher

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

data class ZeinProfile(
    val id: String,
    var name: String,
    var mcVersion: String,
    var loader: String,
    var preset: String,
    var javaVer: String,
    var icon: String = "⚡"
)

data class ZeinAccount(
    val id: String,
    val name: String,
    val provider: String,
    val uuid: String,
    val accessToken: String,
    val skinColor: String
)

data class ZeinModModule(val key: String, val title: String, val desc: String, var enabled: Boolean)
data class McVersionItem(val id: String, val type: String, val url: String)

class ZeinStore(ctx: Context) {
    private val prefs: SharedPreferences = ctx.getSharedPreferences("zein_v5", Context.MODE_PRIVATE)

    var activeProfileId: String
        get() = prefs.getString("active_prof", "zein_1211") ?: "zein_1211"
        set(v) = prefs.edit().putString("active_prof", v).apply()

    var activeAccountId: String
        get() = prefs.getString("active_acc", "acc_1") ?: "acc_1"
        set(v) = prefs.edit().putString("active_acc", v).apply()

    var rendererName: String
        get() = prefs.getString("renderer", "MobileGlues") ?: "MobileGlues"
        set(v) = prefs.edit().putString("renderer", v).apply()

    var ramMb: Int
        get() = prefs.getInt("ram_mb", 2048)
        set(v) = prefs.edit().putInt("ram_mb", v).apply()

    var accentTheme: String
        get() = prefs.getString("accent", "Cyan") ?: "Cyan"
        set(v) = prefs.edit().putString("accent", v).apply()

    var msClientId: String
        get() = prefs.getString("ms_client_id", "") ?: ""
        set(v) = prefs.edit().putString("ms_client_id", v).apply()

    fun accentColors(): Pair<String, String> = when (accentTheme) {
        "Coral" -> "#F43F5E" to "#E11D48"
        "Emerald" -> "#10B981" to "#059669"
        "Gold" -> "#F59E0B" to "#D97706"
        else -> "#06B6D4" to "#10B981"
    }

    fun getProfiles(): MutableList<ZeinProfile> {
        val raw = prefs.getString("profiles", null)
        if (raw == null) {
            val def = mutableListOf(
                ZeinProfile("zein_1211", "Zein PvP", "1.21.1", "Fabric", "Competitive", "Java 21", "⚔"),
                ZeinProfile("zein_12111", "Zein Optimized", "1.21.11", "Fabric", "Balanced", "Java 21", "⚡"),
                ZeinProfile("zein_263", "Zein 26.3", "26.3", "Fabric", "Low-End", "Java 25", "❄"),
                ZeinProfile("zein_van", "Clean Vanilla", "1.21.1", "Vanilla", "Balanced", "Java 21", "🛡")
            )
            saveProfiles(def)
            return def
        }
        val arr = JSONArray(raw)
        val list = mutableListOf<ZeinProfile>()
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            list.add(ZeinProfile(o.getString("id"), o.getString("name"), o.getString("mc"), o.getString("loader"), o.getString("preset"), o.getString("java"), o.optString("icon", "⚡")))
        }
        return list
    }

    fun saveProfiles(list: List<ZeinProfile>) {
        val arr = JSONArray()
        list.forEach {
            arr.put(JSONObject().apply {
                put("id", it.id); put("name", it.name); put("mc", it.mcVersion)
                put("loader", it.loader); put("preset", it.preset); put("java", it.javaVer)
                put("icon", it.icon)
            })
        }
        prefs.edit().putString("profiles", arr.toString()).apply()
    }

    fun activeProfile(): ZeinProfile {
        val list = getProfiles()
        return list.find { it.id == activeProfileId } ?: list.first()
    }

    fun getAccounts(): MutableList<ZeinAccount> {
        val raw = prefs.getString("accounts", null)
        if (raw == null) {
            val def = mutableListOf(ZeinAccount("acc_1", "ZeinPlayer", "offline", "00000000-0000-0000-0000-000000000000", "0", "Classic"))
            saveAccounts(def)
            return def
        }
        val arr = JSONArray(raw)
        val list = mutableListOf<ZeinAccount>()
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            list.add(ZeinAccount(o.getString("id"), o.getString("name"), o.optString("provider", "offline"), o.optString("uuid", "0"), o.optString("token", "0"), o.optString("skin", "Classic")))
        }
        return if (list.isEmpty()) mutableListOf(ZeinAccount("acc_1", "ZeinPlayer", "offline", "0", "0", "Classic")) else list
    }

    fun saveAccounts(list: List<ZeinAccount>) {
        val arr = JSONArray()
        list.forEach {
            arr.put(JSONObject().apply {
                put("id", it.id); put("name", it.name); put("provider", it.provider)
                put("uuid", it.uuid); put("token", it.accessToken); put("skin", it.skinColor)
            })
        }
        prefs.edit().putString("accounts", arr.toString()).apply()
    }

    fun activeAccount(): ZeinAccount {
        val list = getAccounts()
        return list.find { it.id == activeAccountId } ?: list.first()
    }

    fun getHudModules(): MutableList<ZeinModModule> {
        val defs = listOf(
            ZeinModModule("fps", "FPS Counter", "Real-time framerate display", true),
            ZeinModModule("cps", "CPS Counter", "Left & Right click speed", true),
            ZeinModModule("ping", "Server & Ping", "Live latency & server IP", true),
            ZeinModModule("xyz", "Coordinates", "X / Y / Z position HUD", true),
            ZeinModModule("armor", "Armor Status", "Durability & equipped gear", false),
            ZeinModModule("keystrokes", "Keystrokes", "WASD + Space live keys", true),
            ZeinModModule("sprint", "ToggleSprint", "Auto-sprint indicator", true),
            ZeinModModule("fullbright", "Fullbright", "Maximum brightness in caves", false)
        )
        defs.forEach { it.enabled = prefs.getBoolean("hud_${it.key}", it.enabled) }
        return defs.toMutableList()
    }

    fun setHudModule(key: String, on: Boolean) = prefs.edit().putBoolean("hud_$key", on).apply()

    fun exportHudConfig(instanceDir: File) {
        instanceDir.mkdirs()
        val cfgFile = File(instanceDir, "zein-hud-config.json")
        val obj = runCatching {
            if (cfgFile.exists()) JSONObject(cfgFile.readText()) else JSONObject()
        }.getOrElse { JSONObject() }
        obj.remove("server_ip")
        getHudModules().forEach { obj.put(it.key, it.enabled) }
        cfgFile.writeText(obj.toString(2))
    }
}
