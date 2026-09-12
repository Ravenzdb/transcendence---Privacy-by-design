#!/usr/bin/env python3
"""Generate placeholder icons for Xiantronix Browser Extension"""

import os
from PIL import Image, ImageDraw, ImageFont

def create_icon(size):
    """Create a circular icon with Xiantronix logo"""
    # Create blank image
    img = Image.new('RGBA', (size, size), (15, 15, 35, 255))
    draw = ImageDraw.Draw(img)
    
    # Draw gradient background
    colors = [(102, 126, 234), (118, 75, 162)]
    for i in range(size):
        for j in range(size):
            ratio = (i + j) / (2 * size)
            r = int(colors[0][0] + (colors[1][0] - colors[0][0]) * ratio)
            g = int(colors[0][1] + (colors[1][1] - colors[0][1]) * ratio)
            b = int(colors[0][2] + (colors[1][2] - colors[0][2]) * ratio)
            img.putpixel((i, j), (r, g, b, 255))
    
    # Draw rocket icon
    center = size // 2
    rocket_size = size // 2
    
    # Rocket body
    rocket_body = [
        (center, center - rocket_size // 2),
        (center + rocket_size // 3, center),
        (center, center + rocket_size // 2),
        (center - rocket_size // 3, center)
    ]
    draw.polygon(rocket_body, fill=(255, 255, 255, 255))
    
    # Rocket flame
    flame_points = [
        (center - rocket_size // 3, center),
        (center, center + rocket_size // 2),
        (center + rocket_size // 3, center)
    ]
    draw.polygon(flame_points, fill=(255, 107, 107, 255))
    
    return img

def main():
    sizes = [16, 32, 48, 128]
    
    for size in sizes:
        icon = create_icon(size)
        icon.save(f'icon{size}.png')
        print(f'Created icon{size}.png')

if __name__ == '__main__':
    main()
