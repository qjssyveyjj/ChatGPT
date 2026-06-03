# ---------- 构建阶段：在 alpine 上编译依赖到独立 venv ----------
FROM python:3.12-alpine AS builder

WORKDIR /app

# alpine 使用 musl，多数包需从源码编译，故安装编译工具链与库头文件
RUN apk add --no-cache \
    build-base \
    musl-dev \
    libffi-dev \
    openblas-dev \
    libxml2-dev \
    libxslt-dev

RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

# ---------- 运行阶段：仅带运行期共享库的精简镜像 ----------
FROM python:3.12-alpine

WORKDIR /app

# 仅安装运行时需要的动态库（numpy/lxml 等）
RUN apk add --no-cache \
    libstdc++ \
    openblas \
    libxml2 \
    libxslt

COPY --from=builder /opt/venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

COPY app ./app

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
