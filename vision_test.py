from google.cloud import vision
import os

def detect_text(path):
    """Detects text in the image at the given path."""
    print("Инициализиране на Google Cloud Vision Client...")
    
    # Клиентът автоматично използва GOOGLE_APPLICATION_CREDENTIALS
    client = vision.ImageAnnotatorClient()

    with open(path, 'rb') as image_file:
        content = image_file.read()

    image = vision.Image(content=content)

    print("Изпращане на заявка за детекция на текст...")
    
    # Изпълнение на заявката
    response = client.text_detection(image=image)
    texts = response.text_annotations

    if texts:
        print(f"\nРазпознат текст:")
        # Първият елемент в texts[0] съдържа целия текст
        print(texts[0].description)
    else:
        print("\nНе е намерен текст в изображението.")

    if response.error.message:
        raise Exception(
            '{}\nFor more info on error messages, check: '
            'https://cloud.google.com/apis/design/errors'.format(
                response.error.message
            )
        )

# Променете това на пътя към вашето изображение!
IMAGE_FILE = r'C:\Path\To\Your\Image.jpg'

if not os.path.exists(IMAGE_FILE):
    print("\nERROR: Image not found at path: {}".format(IMAGE_FILE))
    print("Please change the IMAGE_FILE variable in the script.")
else:
    detect_text(IMAGE_FILE)