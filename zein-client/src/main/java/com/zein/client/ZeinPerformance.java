package com.zein.client;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.option.SimpleOption;
import net.minecraft.text.Text;

public class ZeinPerformance {
    @SuppressWarnings({"unchecked", "rawtypes"})
    private static void setBoolOrEnum(SimpleOption<?> opt, boolean boolVal, String enumName) {
        try {
            Object cur = opt.getValue();
            if (cur instanceof Boolean) {
                ((SimpleOption) opt).setValue(boolVal);
            } else if (cur instanceof Enum<?> e) {
                ((SimpleOption) opt).setValue(Enum.valueOf(e.getDeclaringClass(), enumName));
            }
        } catch (Exception ignored) {}
    }

    public static void applyLowEnd(MinecraftClient mc) {
        if (mc == null || mc.options == null) return;
        try {
            mc.options.getViewDistance().setValue(5);
            mc.options.getSimulationDistance().setValue(5);
            mc.options.getMaxFps().setValue(60);
            mc.options.getEnableVsync().setValue(false);
            mc.options.getEntityShadows().setValue(false);
            mc.options.getMipmapLevels().setValue(0);
            mc.options.getBiomeBlendRadius().setValue(0);
            setBoolOrEnum(mc.options.getAo(), false, "OFF");
            setBoolOrEnum(mc.options.getGraphicsMode(), false, "FAST");
            setBoolOrEnum(mc.options.getCloudRenderMode(), false, "OFF");
            setBoolOrEnum(mc.options.getParticles(), false, "MINIMAL");
            mc.options.write();
        } catch (Exception ignored) {}

        ZeinConfig.perfMode = "low";
        ZeinConfig.fastHud = true;
        ZeinConfig.idleFpsLimit = true;
        ZeinConfig.save();

        if (mc.player != null) {
            mc.player.sendMessage(Text.literal("§b[ZEIN] §aLow-End Smooth Mode Applied!"), true);
        }
    }

    public static void applyHighFps(MinecraftClient mc) {
        if (mc == null || mc.options == null) return;
        try {
            mc.options.getViewDistance().setValue(12);
            mc.options.getSimulationDistance().setValue(10);
            mc.options.getMaxFps().setValue(260);
            mc.options.getEnableVsync().setValue(false);
            mc.options.getEntityShadows().setValue(true);
            mc.options.getMipmapLevels().setValue(4);
            mc.options.getBiomeBlendRadius().setValue(2);
            setBoolOrEnum(mc.options.getAo(), true, "MAX");
            setBoolOrEnum(mc.options.getGraphicsMode(), true, "FANCY");
            setBoolOrEnum(mc.options.getCloudRenderMode(), true, "FAST");
            setBoolOrEnum(mc.options.getParticles(), true, "DECREASED");
            mc.options.write();
        } catch (Exception ignored) {}

        ZeinConfig.perfMode = "high";
        ZeinConfig.fastHud = false;
        ZeinConfig.idleFpsLimit = true;
        ZeinConfig.save();

        if (mc.player != null) {
            mc.player.sendMessage(Text.literal("§b[ZEIN] §6High-End Max FPS Mode Applied!"), true);
        }
    }
}
