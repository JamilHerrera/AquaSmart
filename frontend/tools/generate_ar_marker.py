"""Reproducible original vector art + matching ARToolKit pattern; standard library only."""
from pathlib import Path

# Asymmetric black/white motif. Every module maps exactly to 2x2 template samples.
MODULES = (
    "00000000", "01110100", "01001110", "01101000",
    "00101110", "01110010", "01011010", "00000000",
)


def assets():
    grid = [[0 if MODULES[y // 2][x // 2] == "1" else 255 for x in range(16)] for y in range(16)]
    blocks = []
    for _ in range(4):
        # BGR channels (identical for monochrome), then -90 degrees as upstream encoder.
        blocks.append("\n".join(" ".join(f"{value:3}" for value in row) for _ in range(3) for row in grid))
        grid = [list(row) for row in zip(*grid)][::-1]
    rectangles = ['<rect width="200" height="200" fill="white"/>',
                  '<rect x="20" y="20" width="160" height="160" fill="black"/>',
                  '<rect x="60" y="60" width="80" height="80" fill="white"/>']
    for y, row in enumerate(MODULES):
        for x, bit in enumerate(row):
            if bit == "1":
                rectangles.append(f'<rect x="{60+x*10}" y="{60+y*10}" width="10" height="10" fill="black"/>')
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="150mm" height="150mm" shape-rendering="crispEdges">' + ''.join(rectangles) + '</svg>\n'
    return svg, '\n\n'.join(blocks) + '\n'


if __name__ == "__main__":
    directory = Path(__file__).resolve().parents[1] / "labs/arjs/public/ar-assets"
    svg, pattern = assets()
    (directory / "aquasmart.svg").write_text(svg, encoding="utf-8")
    (directory / "aquasmart.patt").write_text(pattern, encoding="utf-8")
    print("Marcador AquaSmart y patron compatibles generados; Hiro conservado.")
