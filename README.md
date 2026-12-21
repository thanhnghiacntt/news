# Nhịp Việt • Website tin tức và CMS

## 1. Khởi động trên Windows

1. Giải nén toàn bộ gói vào thư mục có quyền ghi, ví dụ D:\NhipViet. Cài Python 3.12 hoặc 3.13 64-bit kèm pip, chọn Add Python to PATH.
2. Chạy start.bat. Lần đầu cần Internet để cài các gói Python vào .venv. Giữ cửa sổ dòng lệnh mở.
3. Khi thấy dòng ADMIN, lưu mật khẩu do ứng dụng tạo. Mở http://127.0.0.1:8000 và chọn Đăng nhập. Email mặc định là admin@example.com. Đổi mật khẩu tại trang cá nhân.
4. Nhấn Ctrl+C để dừng. Các lần sau chỉ chạy lại start.bat. Có thể chạy trực tiếp .venv\Scripts\python.exe run.py khi các gói đã cài.

Nếu muốn đặt mật khẩu ngay từ đầu, sao chép .env.example thành .env rồi đặt ADMIN_EMAIL và ADMIN_PASSWORD trước lần khởi động đầu tiên. Dùng mật khẩu riêng, ít nhất 12 ký tự. Không chia sẻ .env. Sau khi tạo tài khoản có thể bỏ giá trị ADMIN_PASSWORD. Biến này không thay đổi mật khẩu tài khoản đã có. Để đặt lại mật khẩu, mở PowerShell tại thư mục dự án, chạy lệnh sau và nhập mật khẩu theo hướng dẫn.

    .\.venv\Scripts\python.exe backend\manage.py changepassword admin@example.com

Nếu đã đổi email quản trị, thay địa chỉ trong lệnh bằng email hiện tại. Nếu máy có nhiều phiên bản Python, có thể tạo trước môi trường bằng py -3.12 -m venv .venv.

## 2. Linux và macOS

Cài Python 3.12 hoặc 3.13 và venv. Chạy sh start.sh. Khi không dùng script, thực hiện các lệnh sau tại thư mục dự án.

    python3 -m venv .venv
    .venv/bin/python -m pip install -r requirements.txt
    .venv/bin/python run.py

run.py tự chạy migration, thiết lập dữ liệu lần đầu, kiểm tra lịch xuất bản mỗi 30 giây và chạy HTTP bằng Waitress. Backend phục vụ React và API trên cùng một cổng. Không cần Node.js khi chỉ chạy phần mềm. Không mở index.html trực tiếp.

## 3. Dữ liệu và cấu hình

Các biến môi trường thực tế ưu tiên hơn .env. Khởi động lại sau khi thay đổi.

| Biến | Vai trò |
| --- | --- |
| DB_ENGINE=sqlite | Mặc định lưu trong data/news.sqlite3. Cũng chấp nhận file |
| DATA_DIR=data | Thư mục dữ liệu, đường dẫn tương đối tính từ gốc dự án |
| SQLITE_FILE=news.sqlite3 | Tên tệp cơ sở dữ liệu |
| SEED_DEMO=1 | Thêm 52 bài, 112 bình luận, 30 danh mục, 52 ảnh và tài khoản minh họa vào cơ sở dữ liệu mới |
| SEED_DEMO=0 | Bắt đầu chỉ với tài khoản quản trị, tự tạo danh mục và menu trước khi đăng bài |
| HOST, PORT | Mặc định 127.0.0.1 và 8000 |
| ALLOWED_HOSTS | Danh sách hostname cách nhau bằng dấu phẩy, không kèm cổng |
| SITE_URL | URL gốc dùng cho liên kết email. Đổi cùng PORT hoặc tên miền |
| CSRF_TRUSTED_ORIGINS | Các origin (kèm scheme) được phép gửi POST, cách nhau bằng dấu phẩy. Mặc định bằng SITE_URL. Bắt buộc đúng tên miền khi chạy sau reverse proxy HTTPS |
| SECRET_KEY | Nếu bỏ trống sẽ tạo khóa trong data/secret. Lưu khóa ổn định và bảo vệ như mật khẩu |
| VERIFY_EMAIL | 1 để yêu cầu xác thực email trước khi đăng nhập |
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_TLS, FROM_EMAIL | Thông tin máy chủ thư và địa chỉ gửi. Khi chưa cấu hình, thư đặt lại mật khẩu và xác minh chỉ in ra console để thử cục bộ |
| HTTPS | 1 để chỉ gửi cookie qua HTTPS khi đã đặt sau điểm kết thúc TLS |

Tài khoản minh họa ngoài admin không có mật khẩu sử dụng được. Vào CMS → Người dùng → Sửa, đặt mật khẩu riêng cho ban1@example.com và ban2@example.com để thử hai người kiểm duyệt. Hoặc thêm tài khoản mới. Không có nút đổi quyền nhanh ở bản này.

### PostgreSQL

Cài PostgreSQL, tạo cơ sở dữ liệu và tài khoản có quyền tạo bảng, chỉ mục và chạy migration trong schema đích. Ví dụ cấu hình trong .env

    DB_ENGINE=postgresql
    POSTGRES_HOST=127.0.0.1
    POSTGRES_PORT=5432
    POSTGRES_DB=news
    POSTGRES_USER=news_app
    POSTGRES_PASSWORD=thay_bang_mat_khau_rieng
    POSTGRES_SSLMODE=prefer

Dùng verify-full và chứng chỉ CA phù hợp khi kết nối máy chủ PostgreSQL từ xa. Chỉ cần khởi động lại backend sau khi cấu hình. Dịch vụ PostgreSQL phải sẵn sàng. Đổi DB_ENGINE trỏ tới kho dữ liệu khác, không tự sao chép các bản ghi. Ảnh tải lên vẫn nằm ở DATA_DIR/uploads trong cả hai chế độ. Sao lưu thư mục dữ liệu cùng cơ sở dữ liệu. Với SQLite hãy dừng backend trước khi sao chép tệp. Với PostgreSQL có thể dùng pg_dump và pg_restore.

## 4. Cấu trúc và build

| Đường dẫn | Chức năng |
| --- | --- |
| frontend/main.jsx | React, trang tin và các màn hình CMS, Tiptap |
| frontend/style.css, extras.css | Thiết kế responsive và sáng/tối/hệ thống |
| frontend/public | Ảnh minh họa và font Be Vietnam Pro và Inter kèm giấy phép |
| frontend/vite.config.js | Build trực tiếp vào backend/web |
| backend/web | Bản React đã build sẵn. Mỗi lần build sẽ thay nội dung thư mục này |
| backend/cms/models.py, migrations | Mô hình dữ liệu và migration của Django |
| backend/cms/views.py | API, phân quyền, luồng duyệt, tải ảnh, nhập Word |
| backend/server | Cấu hình, URL và WSGI |
| backend/cms/management/commands/bootstrap.py | Khởi tạo quản trị và nhập backend/sample.json một lần |
| backend/cms/tests.py | Bộ kiểm thử Django |
| run.py | Điểm khởi động |

Khi sửa React, dùng Node.js 22.12+ hoặc 24, npm và thực hiện tại thư mục gốc dự án

    cd frontend
    npm ci
    npm run build
    cd ..

Sau khi build, khởi động backend và tải lại trang. Không lưu dữ liệu người dùng vào backend/web. Khi sửa mô hình, tạo migration bằng python backend/manage.py makemigrations cms trong môi trường ảo. Chạy kiểm thử bằng python backend/manage.py test cms. Dùng cơ sở dữ liệu thử nghiệm và VERIFY_EMAIL=0. Kiểm thử PostgreSQL cần quyền tạo cơ sở dữ liệu test.

## 5. Các luồng sử dụng

- Khách xem tin đã xuất bản, tìm kiếm, duyệt chuyên mục, chia sẻ và đăng ký. Độc giả có thể lưu bài, thích, trả lời, báo cáo, chỉnh sửa và xem thông báo trong tài khoản.
- Người kiểm duyệt vào CMS → Viết bài, chọn nhiều danh mục, danh mục chính, soạn nội dung, nhập DOCX, chèn ảnh, lưu nháp hoặc gửi duyệt. Nút Lưu bản nháp lưu vào database. Tự lưu khi nhập là bản dự phòng trên trình duyệt, cùng tài khoản và thiết bị.
- Tài khoản kiểm duyệt khác mở Bài viết → Chờ kiểm duyệt → Chi tiết. Chọn phê duyệt, yêu cầu chỉnh sửa hoặc từ chối. Sau phê duyệt có thể xuất bản ngay hoặc hẹn giờ. Mặc định người kiểm duyệt không tự duyệt. Quản trị viên được tự duyệt. Mỗi lần sửa bài đã đăng, phiên bản công khai được giữ tới khi xuất bản bản mới.
- Bình luận chờ duyệt mặc định, có thể bật duyệt tự động theo từ khóa. Bình luận sửa quay lại hàng chờ. Các thao tác hàng loạt gửi yêu cầu riêng từng dòng, có thể thành công một phần nếu thiếu quyền.
- Admin quản lý danh mục, tài khoản, quyền nghiệp vụ, menu, khối trang chủ và cấu hình. Phạm vi trống nghĩa là mọi danh mục. Khi giới hạn phạm vi, chọn đủ cả danh mục chính và phụ cần dùng. Menu và danh mục độc lập. Sau khi thêm danh mục, chọn Menu → thêm liên kết → Xuất bản menu. Cấu hình riêng cho đầu trang, chân trang và di động.
- Dashboard hiển thị lượt đọc theo ngày và dữ liệu biên tập. Báo cáo có bộ lọc và xuất CSV. Nhật ký giúp xem thay đổi nội dung và trạng thái.

## 6. Kiểm tra và giới hạn

Bản chạy cục bộ được kiểm tra với Python 3.12 trên Linux, Chromium, SQLite và PostgreSQL 16. Sáu nhóm kiểm thử Django bao gồm quyền, phiên và CSRF, phạm vi, phiên bản và hẹn giờ, kiểm duyệt bình luận, nhập DOCX và từ chối tệp ảnh lỗi. Chưa chạy trực tiếp Windows hoặc SMTP bên ngoài.

Đây là bản ứng dụng đầu tiên. Tin và ảnh minh họa không phải thông tin đã xác minh. DOCX hỗ trợ đoạn, tiêu đề, đậm, nghiêng, gạch chân, bảng và ảnh nhúng tương thích, có thể mất bố cục phức tạp. Video dùng URL HTTPS. Thư mục ảnh là nhãn logic. Chức năng phân quyền tùy chỉnh tập trung vào năm nhóm quyền của kiểm duyệt viên. So sánh phiên bản hiển thị hai nội dung cạnh nhau. SEO dùng metadata React và điều hướng hash, chưa có SSR, sitemap XML hay URL slug công khai. Chưa có phân tích thời gian xử lý kiểm duyệt chi tiết, lịch tiếng Việt riêng, thông báo thời gian thực, kiểm tra toàn bộ kết hợp trình duyệt và thiết bị.

Thiết lập mặc định dành cho máy cá nhân. Trước khi công khai cần cấu hình HTTPS, domain, SMTP, sao lưu, giới hạn tần suất ở proxy, quản lý bí mật, kiểm tra phân quyền và tải thực tế. Nội dung tải lên có thể truy cập qua URL ảnh nếu biết đường dẫn. Không tải tài liệu mật. API danh sách hiện trả trọn bộ dữ liệu, cần phân trang phía server khi dữ liệu lớn. Chạy một tiến trình run.py cho cấu hình hiện tại. Hãy dùng dữ liệu và ảnh có quyền phát hành khi đưa vào vận hành.

