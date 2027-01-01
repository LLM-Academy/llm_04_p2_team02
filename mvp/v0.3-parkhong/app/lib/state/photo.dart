import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:image_picker/image_picker.dart';

/// 사진 고르기. 고르지 않고 닫으면 null, 열 수 없는 사진이면 예외.
typedef PickPhoto = Future<Uint8List?> Function();

/// 사진첩에서 한 장을 골라 작게 줄입니다. 밖으로 보내지 않습니다.
Future<Uint8List?> pickFromAlbum() async {
  final file = await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: 640, maxHeight: 640, requestFullMetadata: false);
  return file == null ? null : squarePhoto(await file.readAsBytes());
}

/// 가운데를 네모로 자르고 [size]픽셀로 줄인 PNG. 새로 그리므로 사진에 든 찍은 곳과 날짜는 남지 않습니다.
Future<Uint8List> squarePhoto(Uint8List bytes, {int size = 240}) async {
  final codec = await ui.instantiateImageCodec(bytes);
  final image = (await codec.getNextFrame()).image;
  codec.dispose();
  final side = (image.width < image.height ? image.width : image.height).toDouble(), out = size.toDouble();
  final recorder = ui.PictureRecorder();
  ui.Canvas(recorder).drawImageRect(
    image,
    ui.Rect.fromLTWH((image.width - side) / 2, (image.height - side) / 2, side, side),
    ui.Rect.fromLTWH(0, 0, out, out),
    ui.Paint()..filterQuality = ui.FilterQuality.medium,
  );
  final small = await recorder.endRecording().toImage(size, size);
  image.dispose();
  final png = await small.toByteData(format: ui.ImageByteFormat.png);
  small.dispose();
  return png!.buffer.asUint8List();
}
