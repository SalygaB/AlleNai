import csv
import os

# Read the CSV
csv_path = os.path.join('public', 'questions.csv')
with open(csv_path, 'r', encoding='utf-8') as f:
    reader = csv.reader(f)
    rows = list(reader)

# Scale difficulty: 1-15 -> 1-6
# Mapping: 1-2->1, 3-4->2, 5-6->3, 7-8->4, 9-11->5, 12-15->6
def scale_difficulty(old):
    old = int(old)
    if old <= 2:
        return 1
    elif old <= 4:
        return 2
    elif old <= 6:
        return 3
    elif old <= 8:
        return 4
    elif old <= 11:
        return 5
    else:
        return 6

# Update difficulties (skip header)
for i in range(1, len(rows)):
    if len(rows[i]) >= 3 and rows[i][2].isdigit():
        rows[i][2] = str(scale_difficulty(rows[i][2]))

# Write back
with open(csv_path, 'w', encoding='utf-8', newline='') as f:
    writer = csv.writer(f)
    writer.writerows(rows)

print('Updated difficulty values to 1-6 scale for 10-15 year olds')

