package com.zein.client.mixin;

import com.zein.client.ZeinConfig;
import net.minecraft.client.render.LightmapTextureManager;
import net.minecraft.world.dimension.DimensionType;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(LightmapTextureManager.class)
public class LightmapTextureManagerMixin {
    @Inject(method = "getBrightness(Lnet/minecraft/world/dimension/DimensionType;I)F", at = @At("HEAD"), cancellable = true)
    private static void zein$fullbright(DimensionType type, int lightLevel, CallbackInfoReturnable<Float> cir) {
        if (ZeinConfig.fullbright) {
            cir.setReturnValue(1.0f);
        }
    }
}
