# RunPod Serverless：角色 LoRA 訓練 worker（kohya sd-scripts）
# 底模與輸出都在 Network Volume（anime-models）：
#   讀 /runpod-volume/models/checkpoints/<ckpt>，寫 /runpod-volume/models/loras/<name>.safetensors
# RunPod「Start from GitHub Repo」：Context Path 填 runpod-trainer，Dockerfile Path 填 Dockerfile
FROM pytorch/pytorch:2.5.1-cuda12.4-cudnn9-runtime
ENV DEBIAN_FRONTEND=noninteractive PIP_NO_CACHE_DIR=1 PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends git libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
RUN git clone --depth 1 https://github.com/kohya-ss/sd-scripts /sd-scripts
WORKDIR /sd-scripts
# 鎖住底層 torch，避免其他套件把 torch 升級後 torchvision 對不上
RUN printf "torch==2.5.1\ntorchvision==0.20.1\ntorchaudio==2.5.1\n" > /constraints.txt \
 && pip install -c /constraints.txt -r requirements.txt \
 && pip install -c /constraints.txt bitsandbytes runpod \
 && python -c "import torch, torchvision; from transformers import CLIPTextModel; import bitsandbytes; print(torch.__version__, torchvision.__version__)"
COPY handler.py /handler.py
CMD ["python", "-u", "/handler.py"]
