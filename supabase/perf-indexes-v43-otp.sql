-- সাইন-আপের কোডের সীমা গোনার জন্য ইনডেক্স (ঐচ্ছিক, কিন্তু ভিড়ের দিনের আগে চালানো ভালো)।
-- lib/otp.ts প্রতিটি কোডের আগে দেখে এক ঘণ্টায় কতগুলো কোড গেছে। বারবার চালালেও ক্ষতি নেই, কোনো তথ্য বদলায় না।
create index if not exists idx_otp_created on otp_codes (created_at);
create index if not exists idx_otp_destination_created on otp_codes (destination, created_at desc);
