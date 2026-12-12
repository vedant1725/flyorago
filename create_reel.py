import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
import moviepy as mp

W, H = 1080, 1920
FPS = 24

# Base paths
ASSETS_DIR = r"e:\flyorago final\flyora-frontend\public\images"
SRC_ASSETS = r"e:\flyorago final\flyora-frontend\src\assets"

logo_path = os.path.join(ASSETS_DIR, "flyorago_logo_transparent.png")
plane_path = os.path.join(ASSETS_DIR, "admin_3d_airplane.png")
travelers_path = os.path.join(ASSETS_DIR, "srv_card_travelers_custom.png")
escrow_path = os.path.join(ASSETS_DIR, "srv_card_escrow_custom.png")
kyc_path = os.path.join(ASSETS_DIR, "srv_card_kyc_custom.png")
airport_path = os.path.join(SRC_ASSETS, "airport-background.png")

# Load and prepare images
logo_img = Image.open(logo_path).convert("RGBA").resize((110, 110), Image.Resampling.LANCZOS)
plane_img = Image.open(plane_path).convert("RGBA")
travelers_img = Image.open(travelers_path).convert("RGBA")
escrow_img = Image.open(escrow_path).convert("RGBA")
kyc_img = Image.open(kyc_path).convert("RGBA")

# Fonts
font_impact_huge = ImageFont.truetype(r"C:\Windows\Fonts\impact.ttf", 94)
font_impact_big = ImageFont.truetype(r"C:\Windows\Fonts\impact.ttf", 80)
font_impact_med = ImageFont.truetype(r"C:\Windows\Fonts\impact.ttf", 64)
font_arial_bold = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 46)
font_arial_small = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 34)
font_guj_bold = ImageFont.truetype(r"C:\Windows\Fonts\Nirmala.ttc", 44)
font_guj_small = ImageFont.truetype(r"C:\Windows\Fonts\Nirmala.ttc", 36)

# Load audio files & durations
durations = [6.24, 8.57, 10.42, 6.5, 6.77]
total_duration = sum(durations)
total_frames = int(total_duration * FPS)

scene_starts = [0.0]
for d in durations[:-1]:
    scene_starts.append(scene_starts[-1] + d)

print(f"Total Duration: {total_duration:.2f}s, Total Frames: {total_frames}")

def draw_top_bar(d, t, progress):
    # Progress Bar at the very top (Retention feature)
    bar_w = int(W * progress)
    d.rectangle([(0, 0), (W, 14)], fill=(20, 30, 45))
    d.rectangle([(0, 0), (bar_w, 14)], fill=(16, 185, 129)) # Emerald green progress
    
    # Top Header Pill
    pill_w, pill_h = 480, 80
    pill_x = (W - pill_w) // 2
    pill_y = 48
    d.rounded_rectangle([(pill_x, pill_y), (pill_x + pill_w, pill_y + pill_h)], radius=40, fill=(15, 23, 42, 230), outline=(56, 189, 248), width=3)
    
    # Text in top bar
    d.text((pill_x + 95, pill_y + 18), "FLYORAGO.ME", font=font_arial_bold, fill=(255, 255, 255))
    # Green live pulse circle
    pulse_r = 9 + int(3 * math.sin(t * 6))
    d.ellipse([(pill_x + 40 - pulse_r, pill_y + 40 - pulse_r), (pill_x + 40 + pulse_r, pill_y + 40 + pulse_r)], fill=(34, 197, 94))

def render_frame_pil(t):
    # Base background: Deep sleek tech luxury gradient
    # Color interpolation over time
    frame = Image.new("RGB", (W, H), (6, 11, 24))
    d = ImageDraw.Draw(frame)
    
    # Subtle ambient lighting glow
    cx, cy = W // 2, 850
    glow_r = 450 + int(40 * math.sin(t * 2))
    # Draw radial gradient background
    for r in range(glow_r, 0, -25):
        alpha = int((1.0 - r / glow_r) * 45)
        d.ellipse([(cx - r, cy - r), (cx + r, cy + r)], fill=(8 + alpha//3, 22 + alpha, 45 + alpha*2))

    # Determine current scene
    if t < scene_starts[1]:
        # --- SCENE 1: THE VIRAL HOOK (0 - 6.24s) ---
        st = t - scene_starts[0]
        
        # Big Catchy Hook Pill
        d.rounded_rectangle([(120, 200), (960, 320)], radius=30, fill=(245, 158, 11), outline=(255, 255, 255), width=4)
        d.text((W // 2, 260), "✈️ TRAVEL HACK 2026", font=font_impact_med, fill=(0, 0, 0), anchor="mm")
        
        # Giant Headline
        d.text((W // 2, 420), "IS YOUR FLIGHT", font=font_impact_huge, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 530), "TICKET FREE?!", font=font_impact_huge, fill=(250, 204, 21), anchor="mm") # Yellow
        
        # Center Image: 3D Airplane with floating animation
        bob_y = int(25 * math.sin(st * 3.5))
        scale = 0.58
        pw, ph = int(plane_img.width * scale), int(plane_img.height * scale)
        p_resized = plane_img.resize((pw, ph), Image.Resampling.LANCZOS)
        
        # Rounded card for plane
        card_w, card_h = 920, 560
        card_x = (W - card_w) // 2
        card_y = 660 + bob_y
        d.rounded_rectangle([(card_x, card_y), (card_x + card_w, card_y + card_h)], radius=36, fill=(15, 28, 50), outline=(14, 165, 233), width=4)
        
        # Paste plane inside card
        px = card_x + (card_w - pw) // 2
        py = card_y + (card_h - ph) // 2
        frame.paste(p_resized, (px, py), p_resized)
        
        # Floating Stat Badges
        # Badge 1: Left
        d.rounded_rectangle([(card_x - 30, card_y + 120), (card_x + 360, card_y + 240)], radius=25, fill=(16, 185, 129), outline=(255, 255, 255), width=3)
        d.text((card_x + 165, card_y + 180), "EARN ₹15,000+", font=font_impact_med, fill=(255, 255, 255), anchor="mm")
        
        # Badge 2: Right
        d.rounded_rectangle([(card_x + card_w - 380, card_y + 360), (card_x + card_w + 30, card_y + 480)], radius=25, fill=(239, 68, 68), outline=(255, 255, 255), width=3)
        d.text((card_x + card_w - 175, card_y + 420), "0 EXTRA COST", font=font_impact_med, fill=(255, 255, 255), anchor="mm")

        # Bottom Subtitle Pill (Gujarati Subtitle)
        d.rounded_rectangle([(80, 1540), (1000, 1720)], radius=30, fill=(0, 0, 0, 220), outline=(250, 204, 21), width=4)
        d.text((W // 2, 1600), "શું તમે જાણો છો કે તમારી આગામી ફ્લાઇટ ટિકિટ", font=font_guj_bold, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 1665), "લગભગ ફ્રી થઈ શકે છે?! ✈️", font=font_guj_bold, fill=(250, 204, 21), anchor="mm")

    elif t < scene_starts[2]:
        # --- SCENE 2: THE PROBLEM (6.24s - 14.81s) ---
        st = t - scene_starts[1]
        
        d.rounded_rectangle([(140, 200), (940, 320)], radius=30, fill=(239, 68, 68), outline=(255, 255, 255), width=4)
        d.text((W // 2, 260), "❌ THE BIGGEST MISTAKE", font=font_impact_med, fill=(255, 255, 255), anchor="mm")
        
        d.text((W // 2, 420), "5 TO 10 KG EMPTY LUGGAGE", font=font_impact_huge, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 530), "WASTED EVERY TRIP!", font=font_impact_huge, fill=(239, 68, 68), anchor="mm")
        
        # Center Travelers Image Card
        scale = 0.58
        tw, th = int(travelers_img.width * scale), int(travelers_img.height * scale)
        t_resized = travelers_img.resize((tw, th), Image.Resampling.LANCZOS)
        
        card_w, card_h = 920, 600
        card_x = (W - card_w) // 2
        card_y = 660
        d.rounded_rectangle([(card_x, card_y), (card_x + card_w, card_y + card_h)], radius=36, fill=(15, 28, 50), outline=(239, 68, 68), width=4)
        
        tx = card_x + (card_w - tw) // 2
        ty = card_y + (card_h - th) // 2
        frame.paste(t_resized, (tx, ty), t_resized)
        
        # Luggage Tag Overlay
        d.rounded_rectangle([(card_x + 50, card_y + 40), (card_x + 540, card_y + 140)], radius=20, fill=(250, 204, 21), outline=(0, 0, 0), width=3)
        d.text((card_x + 295, card_y + 90), "🎒 SPARE SPACE = CASH", font=font_arial_bold, fill=(0, 0, 0), anchor="mm")
        
        # Gujarati Subtitles
        d.rounded_rectangle([(80, 1540), (1000, 1720)], radius=30, fill=(0, 0, 0, 220), outline=(239, 68, 68), width=4)
        d.text((W // 2, 1600), "બેગમાં ખાલી રહેતી જગ્યાથી તમે", font=font_guj_bold, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 1665), "₹15,000 સુધી રોકડ કમાઈ શકો છો! 💰", font=font_guj_bold, fill=(52, 211, 153), anchor="mm")

    elif t < scene_starts[3]:
        # --- SCENE 3: HOW IT WORKS (14.81s - 25.23s) ---
        st = t - scene_starts[2]
        
        d.rounded_rectangle([(140, 200), (940, 320)], radius=30, fill=(14, 165, 233), outline=(255, 255, 255), width=4)
        d.text((W // 2, 260), "🚀 HOW FLYORAGO WORKS", font=font_impact_med, fill=(255, 255, 255), anchor="mm")
        
        d.text((W // 2, 420), "3 SUPER SIMPLE STEPS", font=font_impact_huge, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 530), "TO EARN WHILE TRAVELING", font=font_impact_big, fill=(56, 189, 248), anchor="mm")
        
        # 3 Animated Step Cards
        steps = [
            ("1. LIST YOUR FLIGHT", "Post route (e.g. AMD ✈️ LHR) & extra KG", (16, 185, 129)),
            ("2. ACCEPT URGENT PARCEL", "Clothes, books, docs from verified senders", (245, 158, 11)),
            ("3. HANDOVER & GET PAID", "Land at destination, OTP verify, instant cash!", (14, 165, 233))
        ]
        
        start_y = 660
        for i, (title, desc, color) in enumerate(steps):
            sy = start_y + i * 260
            # Highlight step based on time
            is_active = (i == int(st / 3.4) % 3)
            border_w = 6 if is_active else 2
            bg_col = (20, 35, 60) if is_active else (12, 20, 38)
            
            d.rounded_rectangle([(100, sy), (980, sy + 220)], radius=28, fill=bg_col, outline=color, width=border_w)
            
            # Step badge
            d.rounded_rectangle([(130, sy + 30), (520, sy + 100)], radius=18, fill=color)
            d.text((325, sy + 65), title, font=font_arial_bold, fill=(0, 0, 0) if color == (245, 158, 11) else (255, 255, 255), anchor="mm")
            
            d.text((140, sy + 155), desc, font=font_arial_small, fill=(220, 230, 245))
        
        # Gujarati Subtitles
        d.rounded_rectangle([(80, 1540), (1000, 1720)], radius=30, fill=(0, 0, 0, 220), outline=(14, 165, 233), width=4)
        d.text((W // 2, 1600), "ટ્રિપ લિસ્ટ કરો, વેરિફાઇડ પાર્સલ લો અને", font=font_guj_bold, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 1665), "લેન્ડ થતાં જ સીધા પૈસા મેળવો! 💸", font=font_guj_bold, fill=(56, 189, 248), anchor="mm")

    elif t < scene_starts[4]:
        # --- SCENE 4: TRUST & SAFETY (25.23s - 31.73s) ---
        st = t - scene_starts[3]
        
        d.rounded_rectangle([(140, 200), (940, 320)], radius=30, fill=(16, 185, 129), outline=(255, 255, 255), width=4)
        d.text((W // 2, 260), "🛡️ 100% SAFE & LEGAL", font=font_impact_med, fill=(255, 255, 255), anchor="mm")
        
        d.text((W // 2, 420), "STRICT SAFETY PROTOCOL", font=font_impact_huge, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 530), "PEACE OF MIND GUARANTEED", font=font_impact_big, fill=(52, 211, 153), anchor="mm")
        
        # Center KYC Image Card
        scale = 0.58
        kw, kh = int(kyc_img.width * scale), int(kyc_img.height * scale)
        k_resized = kyc_img.resize((kw, kh), Image.Resampling.LANCZOS)
        
        card_w, card_h = 920, 600
        card_x = (W - card_w) // 2
        card_y = 660
        d.rounded_rectangle([(card_x, card_y), (card_x + card_w, card_y + card_h)], radius=36, fill=(15, 28, 50), outline=(16, 185, 129), width=4)
        
        kx = card_x + (card_w - kw) // 2
        ky = card_y + (card_h - kh) // 2
        frame.paste(k_resized, (kx, ky), k_resized)
        
        # 2 Badges
        d.rounded_rectangle([(card_x + 40, card_y + 40), (card_x + 520, card_y + 130)], radius=20, fill=(16, 185, 129), outline=(255, 255, 255), width=3)
        d.text((card_x + 280, card_y + 85), "✅ GOVT ID VERIFIED", font=font_arial_bold, fill=(255, 255, 255), anchor="mm")
        
        d.rounded_rectangle([(card_x + 400, card_y + 470), (card_x + 880, card_y + 560)], radius=20, fill=(245, 158, 11), outline=(0, 0, 0), width=3)
        d.text((card_x + 640, card_y + 515), "📦 OPEN-BOX INSPECT", font=font_arial_bold, fill=(0, 0, 0), anchor="mm")

        # Gujarati Subtitles
        d.rounded_rectangle([(80, 1540), (1000, 1720)], radius=30, fill=(0, 0, 0, 220), outline=(16, 185, 129), width=4)
        d.text((W // 2, 1600), "ગવર્નમેન્ટ આઈડી અને ઓપન બોક્સ ચેકિંગ સાથે", font=font_guj_bold, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 1665), "તમારો સામાન 100% સુરક્ષિત! 🔒", font=font_guj_bold, fill=(52, 211, 153), anchor="mm")

    else:
        # --- SCENE 5: HIGH-CONVERTING CTA (31.73s - 38.5s) ---
        st = t - scene_starts[4]
        
        # Pulsing CTA Banner
        pulse = int(12 * math.sin(st * 5))
        d.rounded_rectangle([(100 - pulse, 200 - pulse//2), (980 + pulse, 340 + pulse//2)], radius=36, fill=(245, 158, 11), outline=(255, 255, 255), width=6)
        d.text((W // 2, 270), "🔥 COMMENT 'FLY' BELOW", font=font_impact_huge, fill=(0, 0, 0), anchor="mm")
        
        d.text((W // 2, 450), "WE WILL DM YOU", font=font_impact_huge, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 560), "THE DIRECT LINK! 🚀", font=font_impact_huge, fill=(56, 189, 248), anchor="mm")
        
        # Center Official Website Card
        card_w, card_h = 920, 560
        card_x = (W - card_w) // 2
        card_y = 680
        d.rounded_rectangle([(card_x, card_y), (card_x + card_w, card_y + card_h)], radius=36, fill=(15, 28, 50), outline=(56, 189, 248), width=5)
        
        # Paste Logo in card
        logo_big = logo_img.resize((180, 180), Image.Resampling.LANCZOS)
        frame.paste(logo_big, (W // 2 - 90, card_y + 60), logo_big)
        
        d.text((W // 2, card_y + 300), "WWW.FLYORAGO.ME", font=font_impact_huge, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, card_y + 390), "India's #1 P2P Luggage Sharing", font=font_arial_bold, fill=(148, 163, 184), anchor="mm")
        
        # Start button
        d.rounded_rectangle([(card_x + 120, card_y + 440), (card_x + card_w - 120, card_y + 520)], radius=25, fill=(16, 185, 129))
        d.text((W // 2, card_y + 480), "START EARNING NOW →", font=font_impact_med, fill=(255, 255, 255), anchor="mm")

        # Gujarati Subtitles
        d.rounded_rectangle([(80, 1540), (1000, 1720)], radius=30, fill=(0, 0, 0, 220), outline=(245, 158, 11), width=4)
        d.text((W // 2, 1600), "આજે જ શરૂ કરવા માટે કમેન્ટ કરો 'FLY'", font=font_guj_bold, fill=(255, 255, 255), anchor="mm")
        d.text((W // 2, 1665), "અથવા વિઝિટ કરો flyorago.me 📲", font=font_guj_bold, fill=(250, 204, 21), anchor="mm")

    # Always draw top bar on every frame
    draw_top_bar(d, t, t / total_duration)
    
    # Return as numpy array for moviepy
    return np.array(frame)

print("Compiling video with MoviePy...")
video_clip = mp.VideoClip(render_frame_pil, duration=total_duration)
audio_clip = mp.AudioFileClip("reel_audio/master_audio.mp3")
video_clip = video_clip.with_audio(audio_clip)

output_mp4 = r"e:\flyorago final\flyorago_viral_reel.mp4"
video_clip.write_videofile(
    output_mp4,
    fps=FPS,
    codec="libx264",
    audio_codec="aac",
    preset="fast",
    threads=4,
    logger="bar"
)

print(f"\n✅ Video successfully exported to: {output_mp4}")

