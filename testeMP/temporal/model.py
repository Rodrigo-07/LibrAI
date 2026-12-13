import math

import torch
from torch import nn

from data import FEATURES, FREQUENCY


class ClipEncoder(nn.Module):
    """Classificador de clipes; valid marca instantes do vídeo versus padding."""

    def __init__(self, architecture, classes, width=96, depth=2):
        super().__init__()
        self.projection = nn.Linear(FEATURES, width)
        self.architecture = architecture
        if architecture == "transformer":
            block = nn.TransformerEncoderLayer(width, 4, width * 4, dropout=0.15,
                                               batch_first=True, activation="gelu")
            self.encoder = nn.TransformerEncoder(block, depth, enable_nested_tensor=False)
            frequencies = torch.exp(torch.arange(0, width, 2) * (-math.log(10000) / width))
            self.register_buffer("frequencies", frequencies)
        elif architecture == "tcn":
            self.encoder = nn.ModuleList([
                nn.Conv1d(width, width, 5, padding=2 * 2**i, dilation=2**i)
                for i in range(depth)
            ])
        else:
            raise ValueError(f"Encoder desconhecido: {architecture}")
        self.dropout = nn.Dropout(0.15)
        self.classifier = nn.Linear(width, classes)

    def forward(self, x, times, valid):
        h = self.projection(x)
        if self.architecture == "transformer":
            angles = times.unsqueeze(-1) * FREQUENCY * self.frequencies
            positions = torch.stack((angles.sin(), angles.cos()), dim=-1).flatten(-2)
            h = self.encoder(h + positions, src_key_padding_mask=~valid)
        else:
            for conv in self.encoder:
                masked = h.masked_fill(~valid.unsqueeze(-1), 0)
                delta = conv(masked.transpose(1, 2)).transpose(1, 2)
                h = h + self.dropout(torch.nn.functional.gelu(delta))
        pooled = h.masked_fill(~valid.unsqueeze(-1), 0).sum(1) / valid.sum(1, keepdim=True)
        return self.classifier(self.dropout(pooled))
