import os
from PIL import Image, ImageDraw, ImageFont
import numpy as np

# Load base image to get header and footer
base_img_path = r'c:\projects\web-thuong-mai-hoa\word\media\image23.png'
base_img = Image.open(base_img_path)
W, H = base_img.size # 1903, 908

# Header is top 148 pixels
header = base_img.crop((0, 0, W, 148))
# Floating AI button exact bbox
ai_btn = base_img.crop((1590, 850, W, H))

# System font paths on Windows
font_sans = "arial.ttf"
font_bold = "arialbd.ttf"
font_italic = "ariali.ttf"

def create_hinh_3_7():
    img = Image.new('RGB', (W, H), color='#FEFCFA')
    img.paste(header, (0, 0))
    img.paste(ai_btn, (1590, 850))
    
    draw = ImageDraw.Draw(img)
    
    # Breadcrumb
    f_sm = ImageFont.truetype(font_sans, 13)
    f_sm_b = ImageFont.truetype(font_bold, 13)
    draw.text((350, 165), "Trang chủ  /  Giỏ hàng  /  Thanh toán  /  ", fill='#7A7163', font=f_sm)
    draw.text((570, 165), "Thanh toán VietQR", fill='#6E2A34', font=f_sm_b)
    
    # Main Card Box
    card_w, card_h = 580, 680
    cx = (W - card_w) // 2
    cy = 195
    
    # Shadow & Card
    draw.rounded_rectangle([cx+2, cy+2, cx+card_w+2, cy+card_h+2], radius=20, fill='#F0E9DF')
    draw.rounded_rectangle([cx, cy, cx+card_w, cy+card_h], radius=20, fill='#FFFFFF', outline='#E4D9C8', width=1)
    
    # Card Header
    f_title = ImageFont.truetype(font_bold, 20)
    draw.text((cx + card_w//2 - 145, cy + 25), "Quét Mã QR Để Thanh Toán", fill='#2B2A26', font=f_title)
    
    f_sub = ImageFont.truetype(font_sans, 13)
    draw.text((cx + card_w//2 - 110, cy + 55), "Đơn hàng: #FLW-20261129-8892", fill='#7A7163', font=f_sub)
    
    # QR Frame Box
    qr_w, qr_h = 240, 240
    qrx = cx + (card_w - qr_w) // 2
    qry = cy + 90
    draw.rounded_rectangle([qrx, qry, qrx+qr_w, qry+qr_h], radius=16, fill='#FFFFFF', outline='#E4D9C8', width=2)
    
    # Draw VietQR Header inside QR Frame
    draw.rectangle([qrx+2, qry+2, qrx+qr_w-2, qry+32], fill='#005B9E') # Napas blue
    f_qr_hd = ImageFont.truetype(font_bold, 11)
    draw.text((qrx + 15, qry + 10), "VIETQR", fill='#FFFFFF', font=f_qr_hd)
    draw.text((qrx + qr_w - 75, qry + 10), "napas 247", fill='#F37021', font=f_qr_hd)
    
    # Draw simulated QR pattern
    np.random.seed(42)
    qr_inner_x, qr_inner_y = qrx + 25, qry + 42
    qr_inner_size = 190
    def draw_finder(ox, oy):
        draw.rectangle([ox, oy, ox+40, oy+40], fill='#000000')
        draw.rectangle([ox+6, oy+6, ox+34, oy+34], fill='#FFFFFF')
        draw.rectangle([ox+12, oy+12, ox+28, oy+28], fill='#000000')
        
    draw_finder(qr_inner_x, qr_inner_y)
    draw_finder(qr_inner_x + qr_inner_size - 40, qr_inner_y)
    draw_finder(qr_inner_x, qr_inner_y + qr_inner_size - 40)
    
    cell_s = 6
    for row in range(qr_inner_size // cell_s):
        for col in range(qr_inner_size // cell_s):
            px = qr_inner_x + col * cell_s
            py = qr_inner_y + row * cell_s
            if (col < 8 and row < 8) or (col > 22 and row < 8) or (col < 8 and row > 22):
                continue
            if 12 <= col <= 18 and 12 <= row <= 18:
                continue
            if np.random.rand() > 0.5:
                draw.rectangle([px, py, px+cell_s-1, py+cell_s-1], fill='#1E293B')
                
    clx, cly = qr_inner_x + 72, qr_inner_y + 72
    draw.rounded_rectangle([clx, cly, clx+46, cly+46], radius=8, fill='#6E2A34', outline='#FFFFFF', width=2)
    draw.text((clx + 12, cly + 10), "KF", fill='#FFFFFF', font=ImageFont.truetype(font_bold, 18))
    
    # Price
    f_price_lbl = ImageFont.truetype(font_sans, 14)
    f_price_val = ImageFont.truetype(font_bold, 24)
    draw.text((cx + 80, cy + 348), "Số tiền thanh toán:", fill='#7A7163', font=f_price_lbl)
    draw.text((cx + 250, cy + 342), "850.000 đ", fill='#6E2A34', font=f_price_val)
    
    # Transfer Details Box
    dt_w, dt_h = 480, 140
    dt_x = cx + (card_w - dt_w) // 2
    dt_y = cy + 385
    draw.rounded_rectangle([dt_x, dt_y, dt_x+dt_w, dt_y+dt_h], radius=12, fill='#FBF6EF', outline='#E4D9C8', width=1)
    
    f_dt_l = ImageFont.truetype(font_sans, 13)
    f_dt_v = ImageFont.truetype(font_bold, 13)
    
    draw.text((dt_x + 16, dt_y + 14), "Ngân hàng:", fill='#7A7163', font=f_dt_l)
    draw.text((dt_x + 150, dt_y + 14), "Vietcombank (VCB) - Chi nhánh Thăng Long", fill='#2B2A26', font=f_dt_v)
    
    draw.text((dt_x + 16, dt_y + 44), "Số tài khoản:", fill='#7A7163', font=f_dt_l)
    draw.text((dt_x + 150, dt_y + 44), "1012345678", fill='#6E2A34', font=ImageFont.truetype(font_bold, 15))
    
    draw.text((dt_x + 16, dt_y + 74), "Chủ tài khoản:", fill='#7A7163', font=f_dt_l)
    draw.text((dt_x + 150, dt_y + 74), "CTY TNHH HOA TUOI KFLOWER VIETNAM", fill='#2B2A26', font=f_dt_v)
    
    draw.text((dt_x + 16, dt_y + 104), "Nội dung CK:", fill='#7A7163', font=f_dt_l)
    draw.text((dt_x + 150, dt_y + 104), "KFLOWER 8892", fill='#005B9E', font=ImageFont.truetype(font_bold, 15))
    
    draw.rounded_rectangle([dt_x + 360, dt_y + 101, dt_x + 460, dt_y + 125], radius=6, fill='#E4D9C8')
    draw.text((dt_x + 375, dt_y + 106), "Sao chép", fill='#2B2A26', font=ImageFont.truetype(font_bold, 11))
    
    # Polling status bar
    st_w, st_h = 480, 52
    st_x = cx + (card_w - st_w) // 2
    st_y = cy + 540
    draw.rounded_rectangle([st_x, st_y, st_x+st_w, st_y+st_h], radius=12, fill='#FFF8EB', outline='#FDE047', width=1)
    
    draw.ellipse([st_x + 20, st_y + 20, st_x + 32, st_y + 32], fill='#F59E0B')
    draw.ellipse([st_x + 23, st_y + 23, st_x + 29, st_y + 29], fill='#FFFFFF')
    
    f_st = ImageFont.truetype(font_bold, 13)
    f_st_sub = ImageFont.truetype(font_sans, 12)
    draw.text((st_x + 45, st_y + 11), "Đang chờ thanh toán qua cổng Webhook...", fill='#92400E', font=f_st)
    draw.text((st_x + 45, st_y + 29), "Hệ thống tự động kiểm tra mỗi 3 giây (Trạng thái đơn cập nhật ngay khi tiền vào)", fill='#B45309', font=f_st_sub)
    
    # Action button
    btn_w, btn_h = 480, 42
    bx = cx + (card_w - btn_w) // 2
    by = cy + 610
    draw.rounded_rectangle([bx, by, bx+btn_w, by+btn_h], radius=10, fill='#6E2A34')
    draw.text((bx + 130, by + 12), "Tôi đã chuyển khoản thành công", fill='#FFFFFF', font=ImageFont.truetype(font_bold, 14))
    
    out_path = r'c:\projects\web-thuong-mai-hoa\hinh_3_7_vietqr_payment.png'
    img.save(out_path, quality=95)
    print('Updated Hình 3.7')

def create_hinh_3_8():
    img = Image.new('RGB', (W, H), color='#FEFCFA')
    img.paste(header, (0, 0))
    img.paste(ai_btn, (1590, 850))
    
    draw = ImageDraw.Draw(img)
    
    f_badge = ImageFont.truetype(font_bold, 12)
    f_h1 = ImageFont.truetype(font_bold, 24)
    f_desc = ImageFont.truetype(font_sans, 13)
    
    draw.rounded_rectangle([W//2 - 80, 160, W//2 + 80, 185], radius=12, fill='#FFE4E6')
    draw.text((W//2 - 68, 165), "🌸 KFlower Express", fill='#6E2A34', font=f_badge)
    
    draw.text((W//2 - 165, 195), "Theo Dõi Tiến Độ Giao Hoa", fill='#2B2A26', font=f_h1)
    draw.text((W//2 - 275, 230), "Nhập mã đơn hàng hoặc số điện thoại để kiểm tra tiến trình cắm hoa và giao hoa thực tế.", fill='#7A7163', font=f_desc)
    
    sb_w, sb_h = 760, 50
    sb_x = (W - sb_w) // 2
    sb_y = 260
    draw.rounded_rectangle([sb_x, sb_y, sb_x+sb_w, sb_y+sb_h], radius=16, fill='#FFFFFF', outline='#E4D9C8', width=1)
    
    draw.rounded_rectangle([sb_x+8, sb_y+6, sb_x+580, sb_y+sb_h-6], radius=12, fill='#FBF6EF', outline='#E4D9C8', width=1)
    f_inp = ImageFont.truetype(font_bold, 14)
    draw.text((sb_x + 25, sb_y + 14), "Mã đơn hàng: FLW-20261129-8892", fill='#2B2A26', font=f_inp)
    
    draw.rounded_rectangle([sb_x+600, sb_y+6, sb_x+sb_w-8, sb_y+sb_h-6], radius=12, fill='#6E2A34')
    draw.text((sb_x + 645, sb_y + 14), "Tra Cứu", fill='#FFFFFF', font=ImageFont.truetype(font_bold, 14))
    
    rc_w, rc_h = 960, 540
    rc_x = (W - rc_w) // 2
    rc_y = 330
    
    draw.rounded_rectangle([rc_x+2, rc_y+2, rc_x+rc_w+2, rc_y+rc_h+2], radius=20, fill='#F0E9DF')
    draw.rounded_rectangle([rc_x, rc_y, rc_x+rc_w, rc_y+rc_h], radius=20, fill='#FFFFFF', outline='#E4D9C8', width=1)
    
    draw.rounded_rectangle([rc_x, rc_y, rc_x+rc_w, rc_y+65], radius=20, fill='#FBF6EF')
    draw.rectangle([rc_x, rc_y+45, rc_x+rc_w, rc_y+65], fill='#FBF6EF')
    draw.line([rc_x, rc_y+65, rc_x+rc_w, rc_y+65], fill='#E4D9C8', width=1)
    
    f_ord_lbl = ImageFont.truetype(font_bold, 11)
    f_ord_no = ImageFont.truetype(font_bold, 17)
    draw.text((rc_x + 25, rc_y + 12), "ĐƠN HÀNG", fill='#7A7163', font=f_ord_lbl)
    draw.text((rc_x + 25, rc_y + 28), "#FLW-20261129-8892", fill='#6E2A34', font=f_ord_no)
    draw.text((rc_x + 240, rc_y + 32), "Ngày đặt: 29/11/2026 14:35", fill='#7A7163', font=ImageFont.truetype(font_sans, 12))
    
    draw.rounded_rectangle([rc_x + rc_w - 180, rc_y + 15, rc_x + rc_w - 25, rc_y + 40], radius=12, fill='#F3E8FF', outline='#D8B4FE')
    draw.text((rc_x + rc_w - 165, rc_y + 20), "Đang Vận Chuyển", fill='#6B21A8', font=ImageFont.truetype(font_bold, 12))
    draw.text((rc_x + rc_w - 170, rc_y + 44), "✓ Đã thanh toán VietQR", fill='#059669', font=ImageFont.truetype(font_bold, 11))
    
    st_y = rc_y + 75
    draw.text((rc_x + 25, st_y + 10), "TIẾN TRÌNH CHUẨN BỊ & GIAO HOA", fill='#7A7163', font=f_ord_lbl)
    draw.text((rc_x + 230, st_y + 8), "Dự kiến giao: Hôm nay 16:30 - 17:30", fill='#2B2A26', font=ImageFont.truetype(font_bold, 13))
    
    step_y = st_y + 55
    draw.line([rc_x + 120, step_y, rc_x + rc_w - 120, step_y], fill='#E2E8F0', width=4)
    draw.line([rc_x + 120, step_y, rc_x + 600, step_y], fill='#6E2A34', width=4)
    
    step_positions = [rc_x + 120, rc_x + 360, rc_x + 600, rc_x + rc_w - 120]
    step_labels = ["1. Đã Tiếp Nhận", "2. Cắm Hoa Tươi", "3. Đang Vận Chuyển", "4. Giao Thành Công"]
    step_times = ["14:35", "15:10", "15:45 (Shipper đang giao)", "Dự kiến 17:00"]
    
    for i, px in enumerate(step_positions):
        if i < 2:
            draw.ellipse([px-18, step_y-18, px+18, step_y+18], fill='#6E2A34', outline='#FFE4E6', width=3)
            draw.text((px-7, step_y-10), "✓", fill='#FFFFFF', font=ImageFont.truetype(font_bold, 15))
        elif i == 2:
            draw.ellipse([px-20, step_y-20, px+20, step_y+20], fill='#6B21A8', outline='#F3E8FF', width=4)
            draw.text((px-6, step_y-10), "3", fill='#FFFFFF', font=ImageFont.truetype(font_bold, 15))
        else:
            draw.ellipse([px-16, step_y-16, px+16, step_y+16], fill='#F1F5F9', outline='#CBD5E1', width=2)
            draw.text((px-5, step_y-8), "4", fill='#94A3B8', font=ImageFont.truetype(font_bold, 13))
            
        f_lbl = ImageFont.truetype(font_bold, 12) if i == 2 else ImageFont.truetype(font_sans, 12)
        c_lbl = '#6B21A8' if i == 2 else ('#2B2A26' if i < 2 else '#94A3B8')
        draw.text((px - 50, step_y + 24), step_labels[i], fill=c_lbl, font=f_lbl)
        draw.text((px - 45, step_y + 40), step_times[i], fill='#7A7163', font=ImageFont.truetype(font_sans, 10))
        
    draw.line([rc_x, st_y + 125, rc_x + rc_w, st_y + 125], fill='#E4D9C8', width=1)
    
    inf_y = st_y + 135
    draw.rounded_rectangle([rc_x + 25, inf_y, rc_x + rc_w//2 - 10, inf_y + 115], radius=12, fill='#FBF6EF', outline='#E4D9C8')
    draw.text((rc_x + 40, inf_y + 12), "NGƯỜI NHẬN HOA", fill='#7A7163', font=f_ord_lbl)
    draw.text((rc_x + 40, inf_y + 30), "Nguyễn Thị Mai Linh  ·  0987.654.321", fill='#2B2A26', font=ImageFont.truetype(font_bold, 13))
    draw.text((rc_x + 40, inf_y + 55), "Địa chỉ: Tòa Park 7, KĐT Times City, Hai Bà Trưng, Hà Nội", fill='#524B40', font=ImageFont.truetype(font_sans, 12))
    draw.text((rc_x + 40, inf_y + 80), "Ghi chú: Giao trước 17h, gọi trước khi giao 15 phút.", fill='#7A7163', font=ImageFont.truetype(font_italic, 11))
    
    draw.rounded_rectangle([rc_x + rc_w//2 + 10, inf_y, rc_x + rc_w - 25, inf_y + 115], radius=12, fill='#FBF6EF', outline='#E4D9C8')
    draw.text((rc_x + rc_w//2 + 25, inf_y + 12), "LỜI NHẮN THIỆP CHÚC MỪNG", fill='#7A7163', font=f_ord_lbl)
    draw.rounded_rectangle([rc_x + rc_w//2 + 25, inf_y + 32, rc_x + rc_w - 40, inf_y + 100], radius=8, fill='#FFFFFF', outline='#FFE4E6')
    draw.text((rc_x + rc_w//2 + 35, inf_y + 40), "“Chúc mừng sinh nhật em gái yêu quý! Chúc em luôn", fill='#6E2A34', font=ImageFont.truetype(font_italic, 12))
    draw.text((rc_x + rc_w//2 + 35, inf_y + 60), "rạng rỡ, xinh đẹp và hạnh phúc như những đóa hoa này!”", fill='#6E2A34', font=ImageFont.truetype(font_italic, 12))
    
    prod_y = inf_y + 130
    draw.text((rc_x + 25, prod_y), "SẢN PHẨM TRONG ĐƠN HÀNG", fill='#7A7163', font=f_ord_lbl)
    
    draw.rounded_rectangle([rc_x + 25, prod_y + 18, rc_x + rc_w - 25, prod_y + 70], radius=10, fill='#FFFFFF', outline='#E4D9C8')
    draw.rectangle([rc_x + 35, prod_y + 24, rc_x + 75, prod_y + 64], fill='#FFE4E6')
    draw.text((rc_x + 47, prod_y + 32), "KF", fill='#6E2A34', font=ImageFont.truetype(font_bold, 14))
    draw.text((rc_x + 90, prod_y + 26), "Bó Hoa Tulip Hồng Nhập Khẩu Hà Lan (Tặng kèm thiệp & túi cao cấp)", fill='#2B2A26', font=ImageFont.truetype(font_bold, 13))
    draw.text((rc_x + 90, prod_y + 46), "Số lượng: 1  |  Đơn giá: 850.000 đ", fill='#7A7163', font=ImageFont.truetype(font_sans, 12))
    draw.text((rc_x + rc_w - 140, prod_y + 35), "850.000 đ", fill='#6E2A34', font=ImageFont.truetype(font_bold, 16))
    
    bot_y = prod_y + 80
    draw.line([rc_x, bot_y, rc_x + rc_w, bot_y], fill='#E4D9C8', width=1)
    draw.text((rc_x + 35, bot_y + 14), "Tổng tiền thanh toán:", fill='#7A7163', font=ImageFont.truetype(font_sans, 13))
    draw.text((rc_x + 175, bot_y + 10), "850.000 đ", fill='#6E2A34', font=ImageFont.truetype(font_bold, 20))
    draw.text((rc_x + 275, bot_y + 16), "(Đã bao gồm VAT & Miễn phí vận chuyển)", fill='#059669', font=ImageFont.truetype(font_sans, 11))
    
    draw.rounded_rectangle([rc_x + rc_w - 320, bot_y + 8, rc_x + rc_w - 170, bot_y + 42], radius=8, fill='#F4EDE3')
    draw.text((rc_x + rc_w - 305, bot_y + 16), "Về Đơn hàng của tôi", fill='#6E2A34', font=ImageFont.truetype(font_bold, 12))
    
    draw.rounded_rectangle([rc_x + rc_w - 155, bot_y + 8, rc_x + rc_w - 25, bot_y + 42], radius=8, fill='#6E2A34')
    draw.text((rc_x + rc_w - 140, bot_y + 16), "Tiếp tục mua sắm", fill='#FFFFFF', font=ImageFont.truetype(font_bold, 12))
    
    out_path = r'c:\projects\web-thuong-mai-hoa\hinh_3_8_order_tracking.png'
    img.save(out_path, quality=95)
    print('Updated Hình 3.8')

if __name__ == '__main__':
    create_hinh_3_7()
    create_hinh_3_8()
