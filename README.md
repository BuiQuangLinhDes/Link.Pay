<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/72cdc44e-6be7-4fa8-a4ae-2bf171843986

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Thẻ nợ riêng tư

1. Khi triển khai, đặt NODE_ENV=production và ADMIN_PIN trong phần biến môi trường của máy chủ (hoặc giữ PIN quản trị đã thiết lập trong sổ cũ). Không thêm PIN vào GitHub.
2. Mở **Quản trị**, chọn một người, mở **PIN của thẻ** rồi lưu mã riêng 6–12 chữ số.
3. Gửi cùng địa chỉ trang chủ cho mọi người. Trang chủ hiển thị các thẻ khóa với mã nhận diện. Trong phần quản trị, gửi mã nhận diện và PIN cho chủ thẻ. Người nhận chọn đúng thẻ rồi nhập PIN. Trang đang mở tải lại số liệu mỗi 5 giây.
4. Khi đổi PIN, khách vẫn dùng địa chỉ chung. PIN cũ và phiên xem cũ bị thu hồi. Thẻ đã có PIN vẫn dùng được với cách chọn thẻ này. Nếu mã đã trùng, chọn mã khác.

Khi cập nhật, sao lưu và giữ nguyên thư mục data/ trên máy chủ. ZIP chỉ chứa mã nguồn.
