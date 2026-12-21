package com.zein.client;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.fabricmc.loader.api.FabricLoader;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

public class ZeinConfig {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();

    public static boolean fps = true;
    public static boolean cps = true;
    public static boolean xyz = true;
    public static boolean ping = true;
    public static boolean armor = true;
    public static boolean sprint = true;
    public static boolean keystrokes = true;
    public static boolean fullbright = false;
    public static String perfMode = "balanced";
    public static boolean idleFpsLimit = true;
    public static boolean fastHud = false;
    public static String capeStyle = "cyan";
    public static String badgeTag = "[ZEIN]";

    public static float fpsX = 0.02f, fpsY = 0.03f;
    public static float cpsX = 0.02f, cpsY = 0.09f;
    public static float xyzX = 0.02f, xyzY = 0.15f;
    public static float pingX = 0.02f, pingY = 0.21f;
    public static float sprintX = 0.02f, sprintY = 0.27f;
    public static float armorX = 0.02f, armorY = 0.72f;
    public static float keysX = 0.82f, keysY = 0.04f;

    private static File configFile() {
        return new File(FabricLoader.getInstance().getGameDir().toFile(), "zein-hud-config.json");
    }

    public static void load() {
        try {
            File f = configFile();
            if (!f.exists()) { save(); return; }
            JsonObject o = JsonParser.parseString(Files.readString(f.toPath(), StandardCharsets.UTF_8)).getAsJsonObject();
            if (o.has("fps")) fps = o.get("fps").getAsBoolean();
            if (o.has("cps")) cps = o.get("cps").getAsBoolean();
            if (o.has("xyz")) xyz = o.get("xyz").getAsBoolean();
            if (o.has("ping")) ping = o.get("ping").getAsBoolean();
            if (o.has("armor")) armor = o.get("armor").getAsBoolean();
            if (o.has("sprint")) sprint = o.get("sprint").getAsBoolean();
            if (o.has("keystrokes")) keystrokes = o.get("keystrokes").getAsBoolean();
            if (o.has("fullbright")) fullbright = o.get("fullbright").getAsBoolean();
            if (o.has("perfMode")) perfMode = o.get("perfMode").getAsString();
            if (o.has("idleFpsLimit")) idleFpsLimit = o.get("idleFpsLimit").getAsBoolean();
            if (o.has("fastHud")) fastHud = o.get("fastHud").getAsBoolean();
            if (o.has("capeStyle")) capeStyle = o.get("capeStyle").getAsString();
            if (o.has("badgeTag")) badgeTag = o.get("badgeTag").getAsString();
            if (o.has("fpsX")) fpsX = o.get("fpsX").getAsFloat(); if (o.has("fpsY")) fpsY = o.get("fpsY").getAsFloat();
            if (o.has("cpsX")) cpsX = o.get("cpsX").getAsFloat(); if (o.has("cpsY")) cpsY = o.get("cpsY").getAsFloat();
            if (o.has("xyzX")) xyzX = o.get("xyzX").getAsFloat(); if (o.has("xyzY")) xyzY = o.get("xyzY").getAsFloat();
            if (o.has("pingX")) pingX = o.get("pingX").getAsFloat(); if (o.has("pingY")) pingY = o.get("pingY").getAsFloat();
            if (o.has("sprintX")) sprintX = o.get("sprintX").getAsFloat(); if (o.has("sprintY")) sprintY = o.get("sprintY").getAsFloat();
            if (o.has("armorX")) armorX = o.get("armorX").getAsFloat(); if (o.has("armorY")) armorY = o.get("armorY").getAsFloat();
            if (o.has("keysX")) keysX = o.get("keysX").getAsFloat(); if (o.has("keysY")) keysY = o.get("keysY").getAsFloat();
        } catch (Exception ignored) {}
    }

    public static void save() {
        try {
            JsonObject o = new JsonObject();
            o.addProperty("fps", fps); o.addProperty("cps", cps); o.addProperty("xyz", xyz);
            o.addProperty("ping", ping); o.addProperty("armor", armor); o.addProperty("sprint", sprint);
            o.addProperty("keystrokes", keystrokes); o.addProperty("fullbright", fullbright);
            o.addProperty("perfMode", perfMode); o.addProperty("idleFpsLimit", idleFpsLimit);
            o.addProperty("fastHud", fastHud);
            o.addProperty("capeStyle", capeStyle); o.addProperty("badgeTag", badgeTag);
            o.addProperty("fpsX", fpsX); o.addProperty("fpsY", fpsY);
            o.addProperty("cpsX", cpsX); o.addProperty("cpsY", cpsY);
            o.addProperty("xyzX", xyzX); o.addProperty("xyzY", xyzY);
            o.addProperty("pingX", pingX); o.addProperty("pingY", pingY);
            o.addProperty("sprintX", sprintX); o.addProperty("sprintY", sprintY);
            o.addProperty("armorX", armorX); o.addProperty("armorY", armorY);
            o.addProperty("keysX", keysX); o.addProperty("keysY", keysY);
            Files.writeString(configFile().toPath(), GSON.toJson(o), StandardCharsets.UTF_8);
        } catch (Exception ignored) {}
    }

    public static void resetLayout() {
        fpsX = 0.02f; fpsY = 0.03f; cpsX = 0.02f; cpsY = 0.09f;
        xyzX = 0.02f; xyzY = 0.15f; pingX = 0.02f; pingY = 0.21f;
        sprintX = 0.02f; sprintY = 0.27f; armorX = 0.02f; armorY = 0.72f;
        keysX = 0.82f; keysY = 0.04f; save();
    }
}
