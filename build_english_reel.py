import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import moviepy as mp

W, H = 1080, 1920
FPS = 24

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
font_impact_big = ImageFont.truetype(r"C:\Windows\Fonts\impact.ttf", 72)
font_impact_med = ImageFont.truetype(r"C:\Windows\Fonts\impact.ttf", 52)
font_impact_small = ImageFont.truetype(r"C:\Windows\Fonts\impact.ttf", 40)
font_bold_title = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 44)
font_bold_sub = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 34)
font_bold_small = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 26)
font_mono_bold = ImageFont.truetype(r"C:\Windows\Fonts\courbd.ttf", 30)

# Exact Scene Timings (from composite audio)
# Scene 1: Hook (0.0 to 4.42s)
# Scene 2: Problem (4.42 to 10.95s)
# Scene 3: Solution (10.95 to 18.10s)
# Scene 4: How It Works & Safety (18.10 to 33.65s)
# Scene 5: Viral CTA (33.65 to 38.21s)
TOTAL_DURATION = 38.21
TOTAL_FRAMES = int(TOTAL_DURATION * FPS)

def draw_background(d, t):
    # Deep sleek navy gradient
    d.rectangle([(0, 0), (W, H)], fill=(7, 12, 24))
    
    # Ambient radial lighting (pulsing subtly)
    cx, cy = W // 2, 750
    pulse = int(25 * math.sin(t * 2))
    for r in range(480 + pulse, 0, -35):
        alpha = int((1.0 - r / (480 + pulse)) * 38)
        d.ellipse([(cx - r, cy - r), (cx + r, cy + r)], fill=(10 + alpha//2, 22 + alpha, 48 + alpha*2))
        
    # Modern cyber grid dots
    for x in range(60, W, 120):
        for y in range(160, H - 220, 120):
            d.ellipse([(x-2, y-2), (x+2, y+2)], fill=(28, 42, 68))

def draw_top_bar(frame, d, t):
    progress = min(1.0, t / TOTAL_DURATION)
    bar_w = int(W * progress)
    # Background rail
    d.rectangle([(0, 0), (W, 12)], fill=(20, 30, 50))
    # Active glowing progress
    d.rectangle([(0, 0), (bar_w, 12)], fill=(56, 189, 248))
    
    # Brand Top Header Pill
    pill_w, pill_h = 420, 68
    pill_x = (W - pill_w) // 2
    pill_y = 45
    d.rounded_rectangle([(pill_x, pill_y), (pill_x + pill_w, pill_y + pill_h)], radius=34, fill=(13, 22, 42), outline=(56, 189, 248), width=2)
    
    small_logo = logo_img.resize((48, 48), Image.Resampling.LANCZOS)
    frame.paste(small_logo, (pill_x + 20, pill_y + 10), small_logo)
    d.text((pill_x + 85, pill_y + 16), "FLYORAGO.ME", font=font_bold_sub, fill=(255, 255, 255))
    
    # Green live pulse circle
    pulse_r = 7 + int(2 * math.sin(t * 6))
    d.ellipse([(pill_x + pill_w - 36 - pulse_r, pill_y + 34 - pulse_r), (pill_x + pill_w - 36 + pulse_r, pill_y + 34 + pulse_r)], fill=(34, 197, 94))

def render_frame_pil(t):
    frame = Image.new("RGB", (W, H), (7, 12, 24))
    d = ImageDraw.Draw(frame)
    draw_background(d, t)

    card_x, card_w = 100, 880

    if t < 4.42:
        # === SCENE 1: THE HOOK ===
        st = t
        
        # Category Pill
        d.rounded_rectangle([(320, 240), (760, 310)], radius=25, fill=(245, 158, 11), outline=(255, 255, 255), width=2)
        d.text((W // 2, 275), "✈️ AIR TRAVEL HACK", font=font_impact_med, fill=(0, 0, 0), anchor="mm")
        
        # Punch Headline
        d.text((W // 2, 395), "IS YOUR FLIGHT", font=font_impact_huge, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 495), "TICKET FREE?!", font=font_impact_huge, fill=(251, 191, 36), anchor="mm")
        
        # Hero Card
        card_y, card_h = 580, 740
        d.rounded_rectangle([(card_x, card_y), (card_x + card_w, card_y + card_h)], radius=36, fill=(15, 26, 48), outline=(56, 189, 248), width=3)
        
        # Airplane floating
        scale = 0.52
        pw, ph = int(plane_img.width * scale), int(plane_img.height * scale)
        p_resized = plane_img.resize((pw, ph), Image.Resampling.LANCZOS)
        bob_y = int(16 * math.sin(st * 4.0))
        px = card_x + (card_w - pw) // 2
        py = card_y + 50 + bob_y
        frame.paste(p_resized, (px, py), p_resized)
        
        # 2 Badges Inside Card
        d.rounded_rectangle([(card_x + 50, card_y + card_h - 180), (card_x + 420, card_y + card_h - 60)], radius=22, fill=(16, 185, 129), outline=(255, 255, 255), width=2)
        d.text((card_x + 235, card_y + card_h - 135), "EARN ₹15,000+", font=font_impact_med, fill=(255, 255, 255), anchor="mm")
        d.text((card_x + 235, card_y + card_h - 90), "PER TRIP DIRECT CASH", font=font_bold_small, fill=(220, 255, 235), anchor="mm")
        
        d.rounded_rectangle([(card_x + card_w - 420, card_y + card_h - 180), (card_x + card_w - 50, card_y + card_h - 60)], radius=22, fill=(14, 165, 233), outline=(255, 255, 255), width=2)
        d.text((card_x + card_w - 235, card_y + card_h - 135), "0 EXTRA EFFORT", font=font_impact_med, fill=(255, 255, 255), anchor="mm")
        d.text((card_x + card_w - 235, card_y + card_h - 90), "USE SPARE BAGGAGE", font=font_bold_small, fill=(220, 245, 255), anchor="mm")

        # Subtitle Pill
        d.rounded_rectangle([(120, 1420), (960, 1530)], radius=28, fill=(0, 0, 0), outline=(251, 191, 36), width=3)
        d.text((W // 2, 1475), "Turn Your Empty Luggage Into Real Cash!", font=font_bold_title, fill=(255, 255, 255), anchor="mm")

    elif t < 10.95:
        # === SCENE 2: THE PROBLEM ===
        st = t - 4.42
        
        d.rounded_rectangle([(300, 240), (780, 310)], radius=25, fill=(239, 68, 68), outline=(255, 255, 255), width=2)
        d.text((W // 2, 275), "❌ THE EXPENSIVE MISTAKE", font=font_impact_med, fill=(255, 255, 255), anchor="mm")
        
        d.text((W // 2, 395), "DON'T WASTE YOUR", font=font_impact_huge, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 495), "EMPTY LUGGAGE!", font=font_impact_huge, fill=(248, 113, 113), anchor="mm")
        
        card_y, card_h = 580, 740
        d.rounded_rectangle([(card_x, card_y), (card_x + card_w, card_y + card_h)], radius=36, fill=(15, 26, 48), outline=(239, 68, 68), width=3)
        
        # Travelers Image fitted cleanly inside
        scale = 0.50
        tw, th = int(travelers_img.width * scale), int(travelers_img.height * scale)
        t_resized = travelers_img.resize((tw, th), Image.Resampling.LANCZOS)
        tx = card_x + (card_w - tw) // 2
        ty = card_y + 40
        frame.paste(t_resized, (tx, ty), t_resized)
        
        # Comparison split inside card
        # Left Red Box
        d.rounded_rectangle([(card_x + 50, card_y + card_h - 180), (card_x + 420, card_y + card_h - 60)], radius=20, fill=(45, 15, 20), outline=(239, 68, 68), width=2)
        d.text((card_x + 235, card_y + card_h - 135), "5-10 KG UNUSED", font=font_impact_med, fill=(248, 113, 113), anchor="mm")
        d.text((card_x + 235, card_y + card_h - 90), "= ₹0 LOSS EVERY TRIP", font=font_bold_small, fill=(255, 200, 200), anchor="mm")
        
        # Right Green Box
        d.rounded_rectangle([(card_x + card_w - 420, card_y + card_h - 180), (card_x + card_w - 50, card_y + card_h - 60)], radius=20, fill=(10, 40, 25), outline=(16, 185, 129), width=2)
        d.text((card_x + card_w - 235, card_y + card_h - 135), "ON FLYORAGO", font=font_impact_med, fill=(52, 211, 153), anchor="mm")
        d.text((card_x + card_w - 235, card_y + card_h - 90), "= ₹15,000+ IN CASH", font=font_bold_small, fill=(200, 255, 220), anchor="mm")

        # Subtitle Pill
        d.rounded_rectangle([(120, 1420), (960, 1530)], radius=28, fill=(0, 0, 0), outline=(239, 68, 68), width=3)
        d.text((W // 2, 1475), "Most flyers waste 30% of baggage allowance!", font=font_bold_title, fill=(255, 255, 255), anchor="mm")

    elif t < 18.10:
        # === SCENE 3: THE SOLUTION ===
        st = t - 10.95
        
        d.rounded_rectangle([(310, 240), (770, 310)], radius=25, fill=(16, 185, 129), outline=(255, 255, 255), width=2)
        d.text((W // 2, 275), "🚀 THE SMART SOLUTION", font=font_impact_med, fill=(255, 255, 255), anchor="mm")
        
        d.text((W // 2, 395), "MEET FLYORAGO.ME", font=font_impact_huge, fill=(56, 189, 248), anchor="mm")
        d.text((W // 2, 495), "SPARE SPACE = CASH", font=font_impact_huge, fill=(251, 191, 36), anchor="mm")
        
        # Flight Booking Mockup Card
        card_y, card_h = 580, 740
        d.rounded_rectangle([(card_x, card_y), (card_x + card_w, card_y + card_h)], radius=36, fill=(15, 26, 48), outline=(56, 189, 248), width=3)
        
        # Route Header
        d.rounded_rectangle([(card_x + 40, card_y + 40), (card_x + card_w - 40, card_y + 160)], radius=24, fill=(20, 38, 70), outline=(56, 189, 248), width=2)
        d.text((card_x + 80, card_y + 80), "AHMEDABAD (AMD)", font=font_bold_sub, fill=(255, 255, 255))
        d.text((card_x + 460, card_y + 75), "✈️", font=font_bold_title, fill=(251, 191, 36))
        d.text((card_x + 530, card_y + 80), "LONDON (LHR)", font=font_bold_sub, fill=(255, 255, 255))
        d.text((card_x + 80, card_y + 120), "Active Frequent Route • Verified Match", font=font_bold_small, fill=(148, 163, 184))
        
        # Details Rows
        rows = [
            ("📦 Spare Luggage Space", "8.0 KG Dedicated"),
            ("📝 Parcel Contents", "Urgent Legal Papers & Home Food"),
            ("🛡️ Trust & Security", "Govt ID KYC Approved (100%)")
        ]
        for idx, (label, val) in enumerate(rows):
            ry = card_y + 200 + idx * 105
            d.rounded_rectangle([(card_x + 40, ry), (card_x + card_w - 40, ry + 85)], radius=18, fill=(18, 30, 56))
            d.text((card_x + 70, ry + 25), label, font=font_bold_sub, fill=(200, 220, 245))
            d.text((card_x + card_w - 70, ry + 25), val, font=font_bold_small, fill=(56, 189, 248), anchor="ra")
            
        # Payout Green Banner
        d.rounded_rectangle([(card_x + 40, card_y + card_h - 180), (card_x + card_w - 40, card_y + card_h - 40)], radius=24, fill=(16, 185, 129), outline=(255, 255, 255), width=2)
        d.text((W // 2, card_y + card_h - 125), "💰 GUARANTEED PAYOUT: ₹14,500", font=font_impact_big, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, card_y + card_h - 75), "Direct Bank Deposit Upon Handover", font=font_bold_small, fill=(220, 255, 235), anchor="mm")

        # Subtitle Pill
        d.rounded_rectangle([(120, 1420), (960, 1530)], radius=28, fill=(0, 0, 0), outline=(56, 189, 248), width=3)
        d.text((W // 2, 1475), "Direct P2P Logistics For Flyers & Students", font=font_bold_title, fill=(255, 255, 255), anchor="mm")

    elif t < 33.65:
        # === SCENE 4: 3 SIMPLE STEPS & 100% SAFETY ===
        st = t - 18.10
        
        d.rounded_rectangle([(280, 230), (800, 300)], radius=25, fill=(14, 165, 233), outline=(255, 255, 255), width=2)
        d.text((W // 2, 265), "🔒 100% SAFE & LEGAL", font=font_impact_med, fill=(255, 255, 255), anchor="mm")
        
        d.text((W // 2, 380), "3 SUPER SIMPLE STEPS", font=font_impact_huge, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 470), "TOTAL PEACE OF MIND", font=font_impact_big, fill=(52, 211, 153), anchor="mm")
        
        # 3 Step Cards Stacked (With generous spacing)
        steps = [
            ("1. LIST YOUR FLIGHT", "Post your route & available luggage space in 30 seconds", (56, 189, 248)),
            ("2. OPEN-BOX INSPECT", "Inspect contents & take handover photo directly in app", (251, 191, 36)),
            ("3. INSTANT OTP PAYOUT", "Deliver at destination airport & receive instant payout", (52, 211, 153))
        ]
        
        sy_base = 550
        for idx, (title, desc, col) in enumerate(steps):
            sy = sy_base + idx * 210
            # Highlight current active step
            is_active = (idx == int(st / 5.2) % 3)
            bg_fill = (22, 38, 68) if is_active else (14, 24, 46)
            b_width = 4 if is_active else 2
            
            d.rounded_rectangle([(card_x, sy), (card_x + card_w, sy + 185)], radius=26, fill=bg_fill, outline=col, width=b_width)
            
            # Step header
            d.rounded_rectangle([(card_x + 30, sy + 25), (card_x + 480, sy + 85)], radius=16, fill=col)
            d.text((card_x + 255, sy + 55), title, font=font_bold_sub, fill=(0, 0, 0) if col == (251, 191, 36) else (255, 255, 255), anchor="mm")
            
            d.text((card_x + 40, sy + 125), desc, font=font_bold_small, fill=(210, 225, 245))

        # Bottom Safety Badge Bar
        d.rounded_rectangle([(card_x, 1220), (card_x + card_w, 1330)], radius=22, fill=(12, 30, 25), outline=(52, 211, 153), width=2)
        d.text((W // 2, 1255), "🛡️ 100% GOVT ID KYC • 📦 OPEN-BOX INSPECTION", font=font_bold_sub, fill=(52, 211, 153), anchor="mm")
        d.text((W // 2, 1295), "⚡ SECURE OTP ESCROW PAYMENT PROTECTION", font=font_bold_small, fill=(200, 255, 230), anchor="mm")

        # Subtitle Pill
        d.rounded_rectangle([(120, 1420), (960, 1530)], radius=28, fill=(0, 0, 0), outline=(52, 211, 153), width=3)
        d.text((W // 2, 1475), "You only carry what you inspect & approve!", font=font_bold_title, fill=(255, 255, 255), anchor="mm")

    else:
        # === SCENE 5: HIGH-CONVERTING CTA ===
        st = t - 33.65
        
        # Pulsing Amber Banner
        pulse = int(8 * math.sin(st * 6))
        d.rounded_rectangle([(260 - pulse, 240), (820 + pulse, 310)], radius=25, fill=(251, 191, 36), outline=(255, 255, 255), width=3)
        d.text((W // 2, 275), "🔥 LIMITED TRAVELER ACCESS", font=font_impact_med, fill=(0, 0, 0), anchor="mm")
        
        d.text((W // 2, 395), "START EARNING", font=font_impact_huge, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 495), "ON YOUR NEXT TRIP!", font=font_impact_huge, fill=(56, 189, 248), anchor="mm")
        
        # Central CTA Card
        card_y, card_h = 580, 740
        d.rounded_rectangle([(card_x, card_y), (card_x + card_w, card_y + card_h)], radius=36, fill=(15, 26, 48), outline=(56, 189, 248), width=3)
        
        # Big Logo
        big_logo = logo_img.resize((150, 150), Image.Resampling.LANCZOS)
        frame.paste(big_logo, (W // 2 - 75, card_y + 40), big_logo)
        
        d.text((W // 2, card_y + 235), "WWW.FLYORAGO.ME", font=font_impact_big, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, card_y + 295), "Monetize Luggage • Send Urgent Parcels", font=font_bold_sub, fill=(148, 163, 184), anchor="mm")
        
        # Big Pulsing Button
        btn_pulse = int(6 * math.sin(st * 8))
        d.rounded_rectangle([(card_x + 50 - btn_pulse, card_y + 360), (card_x + card_w - 50 + btn_pulse, card_y + 490)], radius=30, fill=(251, 191, 36), outline=(255, 255, 255), width=3)
        d.text((W // 2, card_y + 425), "COMMENT 'FLY' BELOW 👇", font=font_impact_big, fill=(0, 0, 0), anchor="mm")
        
        d.rounded_rectangle([(card_x + 80, card_y + 530), (card_x + card_w - 80, card_y + 670)], radius=22, fill=(20, 36, 68), outline=(56, 189, 248), width=2)
        d.text((W // 2, card_y + 575), "⚡ Instant Link Sent to Your DM", font=font_bold_title, fill=(56, 189, 248), anchor="mm")
        d.text((W // 2, card_y + 625), "Sign up in 60s & get verified today!", font=font_bold_small, fill=(200, 220, 245), anchor="mm")

        # Subtitle Pill
        d.rounded_rectangle([(120, 1420), (960, 1530)], radius=28, fill=(0, 0, 0), outline=(251, 191, 36), width=3)
        d.text((W // 2, 1475), "Comment 'FLY' to get instant beta access!", font=font_bold_title, fill=(255, 255, 255), anchor="mm")

    # Always render top bar
    draw_top_bar(frame, d, t)
    
    return np.array(frame)

print("Starting MoviePy render for English Reel...")
video_clip = mp.VideoClip(render_frame_pil, duration=TOTAL_DURATION)
audio_clip = mp.AudioFileClip("reel_audio_en/master_en.mp3")
video_clip = video_clip.with_audio(audio_clip)

output_mp4 = r"e:\flyorago final\flyorago_viral_reel_en.mp4"
video_clip.write_videofile(
    output_mp4,
    fps=FPS,
    codec="libx264",
    audio_codec="aac",
    preset="fast",
    threads=4,
    logger="bar"
)

print(f"\n✅ English Reel successfully exported to: {output_mp4}")

