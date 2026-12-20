package com.zein.client;

import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.PlayerSkinDrawer;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.screen.multiplayer.MultiplayerScreen;
import net.minecraft.client.gui.screen.option.OptionsScreen;
import net.minecraft.client.gui.screen.world.SelectWorldScreen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.client.util.SkinTextures;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;

public class ZeinTitleScreen extends Screen {

    public ZeinTitleScreen() {
        super(Text.literal("Zein Client"));
    }

    @Override
    protected void init() {
        int leftX = 36;
        int startY = this.height / 2 - 58;
        int btnW = 195;

        addDrawableChild(ButtonWidget.builder(Text.literal("Singleplayer"), b ->
            client.setScreen(new SelectWorldScreen(this))
        ).dimensions(leftX, startY, btnW, 22).build());

        addDrawableChild(ButtonWidget.builder(Text.literal("Multiplayer"), b ->
            client.setScreen(new MultiplayerScreen(this))
        ).dimensions(leftX, startY + 26, btnW, 22).build());

        addDrawableChild(ButtonWidget.builder(Text.literal("§bZein Mod Menu"), b ->
            client.setScreen(new ZeinModMenuScreen(this))
        ).dimensions(leftX, startY + 52, btnW, 22).build());

        addDrawableChild(ButtonWidget.builder(Text.literal("Options..."), b ->
            client.setScreen(new OptionsScreen(this, client.options))
        ).dimensions(leftX, startY + 80, 95, 22).build());

        addDrawableChild(ButtonWidget.builder(Text.literal("Quit Game"), b ->
            client.scheduleStop()
        ).dimensions(leftX + 100, startY + 80, 95, 22).build());

        int rightX = this.width - 155;
        addDrawableChild(ButtonWidget.builder(Text.literal("§bCustomize Look"), b ->
            client.setScreen(new ZeinWardrobeScreen(this))
        ).dimensions(rightX, this.height / 2 + 44, 120, 22).build());

        addDrawableChild(ButtonWidget.builder(Text.literal("HUD Editor"), b ->
            client.setScreen(new ZeinHudEditorScreen(this))
        ).dimensions(rightX, this.height / 2 + 70, 120, 22).build());
    }

    @Override
    public void renderBackground(DrawContext ctx, int mouseX, int mouseY, float delta) {
        ctx.fillGradient(0, 0, this.width, this.height, 0xFF070B12, 0xFF0F2438);
        ctx.fill(0, 0, this.width, 3, 0xFF06B6D4);
        ctx.fill(0, this.height - 22, this.width, this.height, 0x9905080F);
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.render(ctx, mouseX, mouseY, delta);
        ctx.drawTextWithShadow(textRenderer, Text.literal("§b§lZEIN §f§lCLIENT"), 36, 26, 0xFFFFFF);
        ctx.drawTextWithShadow(textRenderer, Text.literal("§7Original Custom Edition"), 36, 40, 0x94A3B8);

        int cardX = this.width - 160;
        int cardY = this.height / 2 - 78;
        ctx.fill(cardX, cardY, cardX + 130, cardY + 116, 0xAA0D131F);
        ctx.drawBorder(cardX, cardY, 130, 116, 0xFF155E75);

        SkinTextures skin = client.getSkinProvider().getSkinTextures(client.getGameProfile());
        Identifier tex = skin.texture();
        int sx = cardX + 65;
        int sy = cardY + 26;
        PlayerSkinDrawer.draw(ctx, skin, sx - 12, sy, 24);
        ctx.drawTexture(tex, sx - 12, sy + 24, 24, 30, 20f, 20f, 8, 12, 64, 64);
        ctx.drawTexture(tex, sx - 21, sy + 24, 9, 30, 44f, 20f, 4, 12, 64, 64);
        ctx.drawTexture(tex, sx + 12, sy + 24, 9, 30, 36f, 52f, 4, 12, 64, 64);
        ctx.drawTexture(tex, sx - 12, sy + 54, 12, 28, 4f, 20f, 4, 12, 64, 64);
        ctx.drawTexture(tex, sx, sy + 54, 12, 28, 20f, 52f, 4, 12, 64, 64);

        String tag = ZeinConfig.badgeTag.isEmpty() ? "" : "§b" + ZeinConfig.badgeTag + " §f";
        ctx.drawCenteredTextWithShadow(textRenderer, Text.literal(tag + client.getSession().getUsername()), sx, cardY + 8, 0xFFFFFF);

        int mods = FabricLoader.getInstance().getAllMods().size();
        ctx.drawTextWithShadow(textRenderer, Text.literal("Minecraft 1.21.1 | ZeinClient/Fabric (" + mods + " Mods)"), 12, this.height - 15, 0x94A3B8);
    }
}
