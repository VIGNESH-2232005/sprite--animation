import cv2
import numpy as np
from PIL import Image

def process_sprite(input_path, output_path, total_frames=4):
    img = Image.open(input_path).convert("RGBA")
    img_data = np.array(img)
    H, W_total, C = img_data.shape
    W = W_total // total_frames
    
    frames = []
    
    # Target positions
    target_cx = W // 2
    target_by = H - 50 # ground line near the bottom
    
    for i in range(total_frames):
        frame = img_data[:, i*W:(i+1)*W, :]
        
        # Find alpha bounding box
        alpha = frame[:, :, 3]
        rows = np.any(alpha > 0, axis=1)
        cols = np.any(alpha > 0, axis=0)
        
        if not np.any(rows) or not np.any(cols):
            frames.append(frame)
            continue
            
        rmin, rmax = np.where(rows)[0][[0, -1]]
        cmin, cmax = np.where(cols)[0][[0, -1]]
        
        # Current center and bottom
        current_cx = (cmin + cmax) // 2
        current_by = rmax
        
        # Calculate shifts
        dx = target_cx - current_cx
        dy = target_by - current_by
        
        # Create new aligned frame
        aligned_frame = np.zeros_like(frame)
        
        # Translate frame
        M = np.float32([[1, 0, dx], [0, 1, dy]])
        aligned_frame = cv2.warpAffine(frame, M, (W, H), borderMode=cv2.BORDER_CONSTANT, borderValue=(0,0,0,0))
        
        frames.append(aligned_frame)
        
    final_sheet = np.hstack(frames)
    Image.fromarray(final_sheet).save(output_path)
    print(f"Saved aligned sprite sheet to {output_path}")

process_sprite('sir_fixed.png', 'sir_aligned.png')
