-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "user" (
    "user_id" SERIAL NOT NULL,
    "username" VARCHAR(50) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password" VARCHAR(255) NOT NULL,
    "admin" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "degree" (
    "degree_code" INTEGER NOT NULL,
    "degree_name" VARCHAR(255) NOT NULL,

    CONSTRAINT "degree_pkey" PRIMARY KEY ("degree_code")
);

-- CreateTable
CREATE TABLE "course" (
    "course_id" SERIAL NOT NULL,
    "course_name" VARCHAR(255) NOT NULL,
    "semester" INTEGER NOT NULL,
    "degree_code" INTEGER NOT NULL,

    CONSTRAINT "course_pkey" PRIMARY KEY ("course_id")
);

-- CreateTable
CREATE TABLE "script" (
    "script_id" SERIAL NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "upload_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT NOT NULL,
    "number_of_downloads" INTEGER NOT NULL DEFAULT 0,
    "course_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,

    CONSTRAINT "script_pkey" PRIMARY KEY ("script_id")
);

-- CreateTable
CREATE TABLE "file" (
    "file_id" SERIAL NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "file_directory" VARCHAR(500) NOT NULL,
    "file_size" BIGINT NOT NULL,
    "format" VARCHAR(10) NOT NULL,
    "script_id" INTEGER NOT NULL,

    CONSTRAINT "file_pkey" PRIMARY KEY ("file_id")
);

-- CreateTable
CREATE TABLE "favorite_script" (
    "user_id" INTEGER NOT NULL,
    "script_id" INTEGER NOT NULL,
    "date_added" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorite_script_pkey" PRIMARY KEY ("user_id","script_id")
);

-- CreateTable
CREATE TABLE "rating" (
    "rating_id" SERIAL NOT NULL,
    "value" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "script_id" INTEGER NOT NULL,

    CONSTRAINT "rating_pkey" PRIMARY KEY ("rating_id")
);

-- CreateTable
CREATE TABLE "comment" (
    "comment_id" SERIAL NOT NULL,
    "text" TEXT NOT NULL,
    "publish_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "edit_date" TIMESTAMP(3),
    "user_id" INTEGER NOT NULL,
    "script_id" INTEGER NOT NULL,

    CONSTRAINT "comment_pkey" PRIMARY KEY ("comment_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_username_key" ON "user"("username");

-- CreateIndex
CREATE UNIQUE INDEX "user_email_key" ON "user"("email");

-- CreateIndex
CREATE UNIQUE INDEX "course_degree_code_semester_course_name_key" ON "course"("degree_code", "semester", "course_name");

-- CreateIndex
CREATE INDEX "script_course_id_idx" ON "script"("course_id");

-- CreateIndex
CREATE INDEX "script_user_id_idx" ON "script"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "file_script_id_key" ON "file"("script_id");

-- CreateIndex
CREATE UNIQUE INDEX "rating_user_id_script_id_key" ON "rating"("user_id", "script_id");

-- CreateIndex
CREATE INDEX "comment_script_id_idx" ON "comment"("script_id");

-- AddForeignKey
ALTER TABLE "course" ADD CONSTRAINT "course_degree_code_fkey" FOREIGN KEY ("degree_code") REFERENCES "degree"("degree_code") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "script" ADD CONSTRAINT "script_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "course"("course_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "script" ADD CONSTRAINT "script_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "file" ADD CONSTRAINT "file_script_id_fkey" FOREIGN KEY ("script_id") REFERENCES "script"("script_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorite_script" ADD CONSTRAINT "favorite_script_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorite_script" ADD CONSTRAINT "favorite_script_script_id_fkey" FOREIGN KEY ("script_id") REFERENCES "script"("script_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rating" ADD CONSTRAINT "rating_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rating" ADD CONSTRAINT "rating_script_id_fkey" FOREIGN KEY ("script_id") REFERENCES "script"("script_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment" ADD CONSTRAINT "comment_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment" ADD CONSTRAINT "comment_script_id_fkey" FOREIGN KEY ("script_id") REFERENCES "script"("script_id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Ocjena mora biti na ljestvici 1 - 5 (FZ-14)
ALTER TABLE "rating" ADD CONSTRAINT "rating_value_check" CHECK ("value" BETWEEN 1 AND 5);
