# RunPod Serverless：角色 LoRA 訓練 worker（kohya sd-scripts）
# 底模與輸出都在 Network Volume（anime-models）：
#   讀 /runpod-volume/models/checkpoints/<ckpt>，寫 /runpod-volume/models/loras/<name>.safetensors
# RunPod「Start from GitHub Repo」：Context Path 填 runpod-trainer，Dockerfile Path 填 Dockerfile
# sd-scripts README 建議 torch 2.6.0＋torchvision 0.21.0（CUDA 12.4）；requirements 的 transformers 5.x 需要 torch ≥2.6
FROM pytorch/pytorch:2.6.0-cuda12.4-cudnn9-runtime
ENV DEBIAN_FRONTEND=noninteractive PIP_NO_CACHE_DIR=1 PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends git libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
RUN git clone --depth 1 https://github.com/kohya-ss/sd-scripts /sd-scripts
WORKDIR /sd-scripts
# 鎖成映像檔內建的 torch／torchvision，不讓其他套件重裝（2026-12-02 用 pip --dry-run 驗證可解析）
RUN printf "torch==2.6.0\ntorchvision==0.21.0\n" > /constraints.txt \
 && pip install -c /constraints.txt -r requirements.txt \
 && pip install -c /constraints.txt runpod
COPY handler.py /handler.py
CMD ["python", "-u", "/handler.py"]
