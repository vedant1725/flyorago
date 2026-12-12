import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920

ASSETS_DIR = r"e:\flyorago final\flyora-frontend\public\images"
SRC_ASSETS = r"e:\flyorago final\flyora-frontend\src\assets"

logo_path = os.path.join(ASSETS_DIR, "flyorago_logo_transparent.png")
plane_path = os.path.join(ASSETS_DIR, "admin_3d_airplane.png")
travelers_path = os.path.join(ASSETS_DIR, "srv_card_travelers_custom.png")
escrow_path = os.path.join(ASSETS_DIR, "srv_card_escrow_custom.png")
kyc_path = os.path.join(ASSETS_DIR, "srv_card_kyc_custom.png")

logo_img = Image.open(logo_path).convert("RGBA")
plane_img = Image.open(plane_path).convert("RGBA")
travelers_img = Image.open(travelers_path).convert("RGBA")
escrow_img = Image.open(escrow_path).convert("RGBA")
kyc_img = Image.open(kyc_path).convert("RGBA")

# Fonts
font_impact_huge = ImageFont.truetype(r"C:\Windows\Fonts\impact.ttf", 84)
font_impact_big = ImageFont.truetype(r"C:\Windows\Fonts\impact.ttf", 68)
font_impact_med = ImageFont.truetype(r"C:\Windows\Fonts\impact.ttf", 52)
font_bold_title = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 46)
font_bold_sub = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 36)
font_bold_small = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 28)
font_mono = ImageFont.truetype(r"C:\Windows\Fonts\courbd.ttf", 32)

def draw_background(d, t=0):
    # Deep navy-slate background
    d.rectangle([(0, 0), (W, H)], fill=(7, 12, 24))
    
    # Ambient radial lighting
    cx, cy = W // 2, 750
    for r in range(450, 0, -30):
        alpha = int((1.0 - r / 450) * 40)
        d.ellipse([(cx - r, cy - r), (cx + r, cy + r)], fill=(12 + alpha//2, 24 + alpha, 50 + alpha*2))
        
    # Subtle modern grid dots
    for x in range(60, W, 120):
        for y in range(160, H - 200, 120):
            d.ellipse([(x-2, y-2), (x+2, y+2)], fill=(30, 45, 75))

def draw_top_bar(d, progress=0.3):
    # Top progress bar
    bar_w = int(W * progress)
    d.rectangle([(0, 0), (W, 12)], fill=(20, 30, 50))
    d.rectangle([(0, 0), (bar_w, 12)], fill=(56, 189, 248)) # Cyan progress
    
    # Header badge
    pill_w, pill_h = 420, 68
    pill_x = (W - pill_w) // 2
    pill_y = 45
    d.rounded_rectangle([(pill_x, pill_y), (pill_x + pill_w, pill_y + pill_h)], radius=34, fill=(13, 22, 42), outline=(56, 189, 248), width=2)
    
    # Logo inside pill
    small_logo = logo_img.resize((48, 48), Image.Resampling.LANCZOS)
    return small_logo, (pill_x + 20, pill_y + 10), (pill_x + 85, pill_y + 16)

def render_scene_1(t=2.0):
    frame = Image.new("RGB", (W, H), (7, 12, 24))
    d = ImageDraw.Draw(frame)
    draw_background(d, t)
    
    # Top bar
    logo_s, logo_pos, text_pos = draw_top_bar(d, 0.1)
    frame.paste(logo_s, logo_pos, logo_s)
    d.text(text_pos, "FLYORAGO.ME", font=font_bold_sub, fill=(255, 255, 255))
    
    # Category Pill
    d.rounded_rectangle([(320, 240), (760, 310)], radius=25, fill=(245, 158, 11), outline=(255, 255, 255), width=2)
    d.text((W // 2, 275), "✈️ AIR TRAVEL HACK", font=font_impact_med, fill=(0, 0, 0), anchor="mm")
    
    # Two-Line Punch Headline (Clean Spacing)
    d.text((W // 2, 395), "IS YOUR FLIGHT", font=font_impact_huge, fill=(255, 255, 255), anchor="mm")
    d.text((W // 2, 495), "TICKET FREE?!", font=font_impact_huge, fill=(251, 191, 36), anchor="mm") # Yellow
    
    # Main Hero Card
    card_x, card_y, card_w, card_h = 100, 580, 880, 740
    d.rounded_rectangle([(card_x, card_y), (card_x + card_w, card_y + card_h)], radius=36, fill=(15, 26, 48), outline=(56, 189, 248), width=3)
    
    # 3D Airplane inside card
    scale = 0.52
    pw, ph = int(plane_img.width * scale), int(plane_img.height * scale)
    p_resized = plane_img.resize((pw, ph), Image.Resampling.LANCZOS)
    px = card_x + (card_w - pw) // 2
    py = card_y + 50 + int(15 * math.sin(t * 3))
    frame.paste(p_resized, (px, py), p_resized)
    
    # 2 Floating Badges INSIDE Card (No overflow!)
    # Left Badge
    d.rounded_rectangle([(card_x + 50, card_y + card_h - 180), (card_x + 420, card_y + card_h - 60)], radius=22, fill=(16, 185, 129), outline=(255, 255, 255), width=2)
    d.text((card_x + 235, card_y + card_h - 135), "EARN ₹15,000+", font=font_impact_med, fill=(255, 255, 255), anchor="mm")
    d.text((card_x + 235, card_y + card_h - 90), "PER TRIP DIRECT CASH", font=font_bold_small, fill=(220, 255, 235), anchor="mm")
    
    # Right Badge
    d.rounded_rectangle([(card_x + card_w - 420, card_y + card_h - 180), (card_x + card_w - 50, card_y + card_h - 60)], radius=22, fill=(14, 165, 233), outline=(255, 255, 255), width=2)
    d.text((card_x + card_w - 235, card_y + card_h - 135), "0 EXTRA EFFORT", font=font_impact_med, fill=(255, 255, 255), anchor="mm")
    d.text((card_x + card_w - 235, card_y + card_h - 90), "USE SPARE BAGGAGE", font=font_bold_small, fill=(220, 245, 255), anchor="mm")

    # Bottom Subtitle Pill
    d.rounded_rectangle([(120, 1420), (960, 1530)], radius=28, fill=(0, 0, 0), outline=(251, 191, 36), width=3)
    d.text((W // 2, 1475), "Turn Your Empty Luggage Into Real Cash!", font=font_bold_title, fill=(255, 255, 255), anchor="mm")
    
    return frame

test_f1 = render_scene_1()
test_f1.save("test_f1.png")
print("Scene 1 rendered cleanly!")

