import csv
import os

# Read the CSV
csv_path = os.path.join('public', 'questions.csv')
with open(csv_path, 'r', encoding='utf-8') as f:
    reader = csv.reader(f)
    rows = list(reader)

# Scale difficulty: 1-15 -> 1-5 (3x easier)
# Divide by 3 and round up, ensuring minimum of 1
def scale_difficulty(old):
    old = int(old)
    # Divide by 3 and round up, but ensure it's at least 1
    scaled = max(1, (old + 2) // 3)
    return scaled

# Update difficulties (skip header)
for i in range(1, len(rows)):
    if len(rows[i]) >= 3 and rows[i][2].isdigit():
        rows[i][2] = str(scale_difficulty(rows[i][2]))

# Write back
with open(csv_path, 'w', encoding='utf-8', newline='') as f:
    writer = csv.writer(f)
    writer.writerows(rows)

print('Updated difficulty values to 1-5 scale (3x easier)')

