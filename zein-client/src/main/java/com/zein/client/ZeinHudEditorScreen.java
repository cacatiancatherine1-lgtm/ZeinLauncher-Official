package com.zein.client;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.text.Text;

public class ZeinHudEditorScreen extends Screen {
    private final Screen parent;
    private boolean snap = true;
    private String dragging = null;

    public ZeinHudEditorScreen(Screen parent) {
        super(Text.literal("Zein HUD Editor"));
        this.parent = parent;
    }

    @Override
    protected void init() {
        int cx = this.width / 2;
        addDrawableChild(ButtonWidget.builder(Text.literal("Snap: " + (snap ? "§aON" : "§cOFF")), b -> {
            snap = !snap;
            b.setMessage(Text.literal("Snap: " + (snap ? "§aON" : "§cOFF")));
        }).dimensions(cx - 105, 8, 66, 20).build());
        addDrawableChild(ButtonWidget.builder(Text.literal("Reset"), b -> ZeinConfig.resetLayout()).dimensions(cx - 33, 8, 66, 20).build());
        addDrawableChild(ButtonWidget.builder(Text.literal("§aDone"), b -> { ZeinConfig.save(); client.setScreen(parent); }).dimensions(cx + 39, 8, 66, 20).build());
    }

    @Override
    public void renderBackground(DrawContext ctx, int mouseX, int mouseY, float delta) {
        ctx.fill(0, 0, this.width, this.height, 0xAA05080F);
    }

    private void drawBox(DrawContext ctx, String id, String label, float xp, float yp, int w, int h, boolean enabled) {
        int x = (int) (xp * this.width);
        int y = (int) (yp * this.height);
        ctx.fill(x, y, x + w, y + h, enabled ? 0xAA0D131F : 0x660D131F);
        int border = id.equals(dragging) ? 0xFF10B981 : (enabled ? 0xFF06B6D4 : 0xFF475569);
        ctx.drawBorder(x, y, w, h, border);
        ctx.drawTextWithShadow(textRenderer, Text.literal(enabled ? label : "§7" + label + " (OFF)"), x + 5, y + 4, 0xFFFFFF);
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.render(ctx, mouseX, mouseY, delta);
        drawBox(ctx, "fps", "FPS 120", ZeinConfig.fpsX, ZeinConfig.fpsY, 64, 16, ZeinConfig.fps);
        drawBox(ctx, "cps", "CPS 12 | 8", ZeinConfig.cpsX, ZeinConfig.cpsY, 72, 16, ZeinConfig.cps);
        drawBox(ctx, "xyz", "XYZ 0 64 0", ZeinConfig.xyzX, ZeinConfig.xyzY, 84, 16, ZeinConfig.xyz);
        drawBox(ctx, "ping", "24ms", ZeinConfig.pingX, ZeinConfig.pingY, 54, 16, ZeinConfig.ping);
        drawBox(ctx, "sprint", "SPRINT ON", ZeinConfig.sprintX, ZeinConfig.sprintY, 72, 16, ZeinConfig.sprint);
        drawBox(ctx, "armor", "ARMOR", ZeinConfig.armorX, ZeinConfig.armorY, 74, 20, ZeinConfig.armor);
        drawBox(ctx, "keys", "WASD+", ZeinConfig.keysX, ZeinConfig.keysY, 54, 64, ZeinConfig.keystrokes);
        ctx.drawCenteredTextWithShadow(textRenderer, Text.literal("§7Drag any HUD widget • Done to save"), this.width / 2, this.height - 16, 0xCBD5E1);
    }

    private boolean hit(double mx, double my, float xp, float yp, int w, int h) {
        int x = (int) (xp * this.width); int y = (int) (yp * this.height);
        return mx >= x && mx <= x + w && my >= y && my <= y + h;
    }

    @Override
    public boolean mouseClicked(double mx, double my, int button) {
        if (super.mouseClicked(mx, my, button)) return true;
        if (hit(mx, my, ZeinConfig.fpsX, ZeinConfig.fpsY, 64, 16)) dragging = "fps";
        else if (hit(mx, my, ZeinConfig.cpsX, ZeinConfig.cpsY, 72, 16)) dragging = "cps";
        else if (hit(mx, my, ZeinConfig.xyzX, ZeinConfig.xyzY, 84, 16)) dragging = "xyz";
        else if (hit(mx, my, ZeinConfig.pingX, ZeinConfig.pingY, 54, 16)) dragging = "ping";
        else if (hit(mx, my, ZeinConfig.sprintX, ZeinConfig.sprintY, 72, 16)) dragging = "sprint";
        else if (hit(mx, my, ZeinConfig.armorX, ZeinConfig.armorY, 74, 20)) dragging = "armor";
        else if (hit(mx, my, ZeinConfig.keysX, ZeinConfig.keysY, 54, 64)) dragging = "keys";
        return dragging != null;
    }

    @Override
    public boolean mouseDragged(double mx, double my, int button, double dx, double dy) {
        if (dragging == null) return super.mouseDragged(mx, my, button, dx, dy);
        float nx = (float) Math.max(0.01, Math.min(0.90, mx / this.width));
        float ny = (float) Math.max(0.06, Math.min(0.90, my / this.height));
        if (snap) { nx = Math.round(nx * 50f) / 50f; ny = Math.round(ny * 50f) / 50f; }
        switch (dragging) {
            case "fps" -> { ZeinConfig.fpsX = nx; ZeinConfig.fpsY = ny; }
            case "cps" -> { ZeinConfig.cpsX = nx; ZeinConfig.cpsY = ny; }
            case "xyz" -> { ZeinConfig.xyzX = nx; ZeinConfig.xyzY = ny; }
            case "ping" -> { ZeinConfig.pingX = nx; ZeinConfig.pingY = ny; }
            case "sprint" -> { ZeinConfig.sprintX = nx; ZeinConfig.sprintY = ny; }
            case "armor" -> { ZeinConfig.armorX = nx; ZeinConfig.armorY = ny; }
            case "keys" -> { ZeinConfig.keysX = nx; ZeinConfig.keysY = ny; }
        }
        return true;
    }

    @Override
    public boolean mouseReleased(double mx, double my, int button) { dragging = null; return super.mouseReleased(mx, my, button); }
}
