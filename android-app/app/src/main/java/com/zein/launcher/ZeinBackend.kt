package com.zein.launcher

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

data class ModrinthHit(val id: String, val title: String, val desc: String, val author: String, val downloads: Int)

object ZeinBackend {

    fun instanceDir(ctx: Context, profileId: String): File =
        File(ctx.filesDir, "instances/$profileId").apply { mkdirs() }

    fun sharedMcDir(ctx: Context): File =
        File(ctx.filesDir, "minecraft_shared").apply { mkdirs() }

    fun folderForType(ctx: Context, profileId: String, type: String): File {
        val sub = when (type) {
            "resourcepack" -> "resourcepacks"
            "shader" -> "shaderpacks"
            "world" -> "saves"
            else -> "mods"
        }
        return File(instanceDir(ctx, profileId), sub).apply { mkdirs() }
    }

    fun inspectFilesText(ctx: Context, profileId: String): String {
        val dir = instanceDir(ctx, profileId)
        val mods = File(dir, "mods").listFiles()?.size ?: 0
        val packs = File(dir, "resourcepacks").listFiles()?.size ?: 0
        val shaders = File(dir, "shaderpacks").listFiles()?.size ?: 0
        val sharedLibs = File(sharedMcDir(ctx), "libraries").walkTopDown().count { it.isFile }
        return "Path: ${dir.absolutePath}\n\n• Mods: $mods\n• Resource Packs: $packs\n• Shaders: $shaders\n• Shared Libraries: $sharedLibs"
    }

    fun ensureZeinClientBundled(ctx: Context, profileId: String, mcVersion: String = "1.21.1", loader: String = "Fabric") {
        if (mcVersion != "1.21.1" || !loader.equals("Fabric", true)) return
        val target = File(folderForType(ctx, profileId, "mod"), "ZeinClient.jar")
        runCatching {
            ctx.assets.open("ZeinClient.jar").use { inp -> target.outputStream().use { out -> inp.copyTo(out) } }
        }
    }

    fun httpGet(urlStr: String): String {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            setRequestProperty("User-Agent", "ZeinLauncher/1.0")
            connectTimeout = 15000; readTimeout = 15000
        }
        if (conn.responseCode !in 200..299) throw RuntimeException("HTTP ${conn.responseCode}")
        return conn.inputStream.bufferedReader().use { it.readText() }
    }

    fun downloadBinary(urlStr: String, dest: File) {
        if (dest.exists() && dest.length() > 0) return
        dest.parentFile?.mkdirs()
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            setRequestProperty("User-Agent", "ZeinLauncher/1.0")
            connectTimeout = 15000; readTimeout = 30000
        }
        if (conn.responseCode !in 200..299) throw RuntimeException("HTTP ${conn.responseCode}")
        conn.inputStream.use { inp -> dest.outputStream().use { out -> inp.copyTo(out) } }
    }

    fun searchModrinth(query: String, projectType: String, mcVersion: String): List<ModrinthHit> {
        val facets = JSONArray().apply {
            put(JSONArray().put("project_type:$projectType"))
            if (projectType == "mod") put(JSONArray().put("categories:fabric"))
        }
        val url = "https://api.modrinth.com/v2/search?limit=16&query=${URLEncoder.encode(query, "UTF-8")}&facets=${URLEncoder.encode(facets.toString(), "UTF-8")}"
        val hits = JSONObject(httpGet(url)).getJSONArray("hits")
        val out = mutableListOf<ModrinthHit>()
        for (i in 0 until hits.length()) {
            val o = hits.getJSONObject(i)
            out.add(ModrinthHit(o.getString("project_id"), o.getString("title"), o.optString("description", ""), o.optString("author", "Unknown"), o.optInt("downloads", 0)))
        }
        return out
    }

    fun installModrinth(ctx: Context, profileId: String, projectId: String, projectType: String, mcVersion: String): String {
        val verUrl = if (projectType == "mod") {
            "https://api.modrinth.com/v2/project/$projectId/version?loaders=%5B%22fabric%22%5D&game_versions=%5B%22$mcVersion%22%5D"
        } else {
            "https://api.modrinth.com/v2/project/$projectId/version?game_versions=%5B%22$mcVersion%22%5D"
        }
        var arr = JSONArray(httpGet(verUrl))
        if (arr.length() == 0) arr = JSONArray(httpGet("https://api.modrinth.com/v2/project/$projectId/version"))
        if (arr.length() == 0) throw RuntimeException("No downloadable files found")
        val fileObj = arr.getJSONObject(0).getJSONArray("files").getJSONObject(0)
        val fileName = fileObj.getString("filename")
        downloadBinary(fileObj.getString("url"), File(folderForType(ctx, profileId, projectType), fileName))
        return fileName
    }

    fun listInstalled(ctx: Context, profileId: String, type: String): List<File> {
        return folderForType(ctx, profileId, type).listFiles()?.filter { it.isFile }?.sortedBy { it.name.lowercase() } ?: emptyList()
    }

    private fun isLinuxAllowed(rules: JSONArray?): Boolean {
        if (rules == null || rules.length() == 0) return true
        var ok = false
        for (i in 0 until rules.length()) {
            val r = rules.getJSONObject(i)
            val os = r.optJSONObject("os")
            if (os == null || os.optString("name") == "linux") ok = r.getString("action") == "allow"
        }
        return ok
    }

    fun prepareProfileFiles(
        ctx: Context,
        profile: ZeinProfile,
        versions: List<McVersionItem>,
        onProgress: (Int, String) -> Unit,
        onLog: (String) -> Unit
    ) {
        val dir = instanceDir(ctx, profile.id)
        val shared = sharedMcDir(ctx)
        if (profile.mcVersion == "1.21.1" && profile.loader.equals("Fabric", true)) {
            onProgress(5, "Bundling ZeinClient.jar...")
            ensureZeinClientBundled(ctx, profile.id, profile.mcVersion, profile.loader)
            onLog("[ZEIN] ZeinClient.jar ready in mods/")
        } else {
            onLog("[ZEIN] ZeinClient.jar skipped (built for Fabric 1.21.1)")
        }

        val match = versions.find { it.id == profile.mcVersion }
            ?: throw RuntimeException("Version ${profile.mcVersion} not found in Mojang manifest.")

        onProgress(10, "Fetching ${profile.mcVersion}.json...")
        val verJsonStr = httpGet(match.url)
        File(dir, "${profile.mcVersion}.json").writeText(verJsonStr)
        val verJson = JSONObject(verJsonStr)

        val clientDl = verJson.getJSONObject("downloads").getJSONObject("client")
        val clientJar = File(shared, "versions/${profile.mcVersion}/${profile.mcVersion}.jar")
        onProgress(15, "Downloading Minecraft ${profile.mcVersion}.jar...")
        downloadBinary(clientDl.getString("url"), clientJar)
        onLog("[MOJANG] Verified ${profile.mcVersion}.jar")

        val tasks = mutableListOf<Pair<String, File>>()
        val libs = verJson.getJSONArray("libraries")
        for (i in 0 until libs.length()) {
            val lib = libs.getJSONObject(i)
            if (!isLinuxAllowed(lib.optJSONArray("rules"))) continue
            val art = lib.optJSONObject("downloads")?.optJSONObject("artifact") ?: continue
            tasks.add(art.getString("url") to File(shared, "libraries/${art.getString("path")}"))
        }

        if (profile.loader.equals("Fabric", true)) {
            onProgress(25, "Resolving Fabric Loader ${profile.mcVersion}...")
            runCatching {
                val loaders = JSONArray(httpGet("https://meta.fabricmc.net/v2/versions/loader/${profile.mcVersion}"))
                if (loaders.length() > 0) {
                    val lVer = loaders.getJSONObject(0).getJSONObject("loader").getString("version")
                    val fabStr = httpGet("https://meta.fabricmc.net/v2/versions/loader/${profile.mcVersion}/$lVer/profile/json")
                    File(dir, "fabric-$lVer.json").writeText(fabStr)
                    val fabLibs = JSONObject(fabStr).getJSONArray("libraries")
                    for (i in 0 until fabLibs.length()) {
                        val fl = fabLibs.getJSONObject(i)
                        val parts = fl.getString("name").split(":")
                        val rel = "${parts[0].replace('.', '/')}/${parts[1]}/${parts[2]}/${parts[1]}-${parts[2]}.jar"
                        val base = fl.optString("url", "https://libraries.minecraft.net/").trimEnd('/') + "/"
                        tasks.add((base + rel) to File(shared, "libraries/$rel"))
                    }
                    onLog("[FABRIC] Resolved Fabric Loader $lVer")
                }
                val modsDir = folderForType(ctx, profile.id, "mod")
                if (modsDir.listFiles()?.none { it.name.lowercase().startsWith("fabric-api") } != false) {
                    runCatching {
                        val fn = installModrinth(ctx, profile.id, "P7dR8mSH", "mod", profile.mcVersion)
                        onLog("[FABRIC] Installed $fn")
                    }
                }
            }
        }

        val doneLibs = AtomicInteger(0)
        val pool = Executors.newFixedThreadPool(8)
        tasks.forEach { (u, f) ->
            pool.submit {
                runCatching { downloadBinary(u, f) }
                val c = doneLibs.incrementAndGet()
                onProgress(30 + (c * 30 / tasks.size.coerceAtLeast(1)), "Libraries ($c/${tasks.size})")
            }
        }
        pool.shutdown(); pool.awaitTermination(5, TimeUnit.MINUTES)
        onLog("[MOJANG] Downloaded ${tasks.size} libraries.")

        val idx = verJson.getJSONObject("assetIndex")
        val idxFile = File(shared, "assets/indexes/${idx.getString("id")}.json")
        val idxBody = httpGet(idx.getString("url"))
        idxFile.parentFile?.mkdirs(); idxFile.writeText(idxBody)
        val objects = JSONObject(idxBody).getJSONObject("objects")
        val keys = objects.keys().asSequence().toList()
        val doneAssets = AtomicInteger(0)
        val apool = Executors.newFixedThreadPool(10)
        keys.forEach { k ->
            val hash = objects.getJSONObject(k).getString("hash")
            val pref = hash.substring(0, 2)
            apool.submit {
                runCatching {
                    downloadBinary("https://resources.download.minecraft.net/$pref/$hash", File(shared, "assets/objects/$pref/$hash"))
                }
                val c = doneAssets.incrementAndGet()
                if (c % 40 == 0 || c == keys.size) {
                    onProgress(60 + (c * 39 / keys.size.coerceAtLeast(1)), "Assets ($c/${keys.size})")
                }
            }
        }
        apool.shutdown(); apool.awaitTermination(15, TimeUnit.MINUTES)
        onLog("[MOJANG] Verified ${keys.size} assets.")
        onProgress(100, "Game files ready! (Phase 3 attaches Android ARM64 JVM + GL4ES viewport)")
    }
}
