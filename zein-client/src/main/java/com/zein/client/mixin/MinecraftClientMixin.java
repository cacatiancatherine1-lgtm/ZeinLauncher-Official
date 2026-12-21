package com.zein.client.mixin;

import com.zein.client.ZeinConfig;
import com.zein.client.ZeinTitleScreen;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.screen.TitleScreen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(MinecraftClient.class)
public class MinecraftClientMixin {
    @Inject(method = "setScreen", at = @At("HEAD"), cancellable = true)
    private void zein$replaceTitleScreen(Screen screen, CallbackInfo ci) {
        if (screen != null && screen.getClass() == TitleScreen.class) {
            ci.cancel();
            ((MinecraftClient) (Object) this).setScreen(new ZeinTitleScreen());
        }
    }

    @Inject(method = "getFramerateLimit", at = @At("HEAD"), cancellable = true)
    private void zein$limitIdleFramerate(CallbackInfoReturnable<Integer> cir) {
        MinecraftClient mc = (MinecraftClient) (Object) this;
        if (ZeinConfig.idleFpsLimit && !mc.isWindowFocused()) {
            cir.setReturnValue(15);
            return;
        }
        if ("low".equals(ZeinConfig.perfMode) && mc.world == null && mc.currentScreen != null) {
            cir.setReturnValue(30);
        }
    }
}
