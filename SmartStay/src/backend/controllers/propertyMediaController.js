const fs = require("fs/promises");
const path = require("path");
const mediaRepository = require("../repositories/propertyMediaRepository");
const { uploadDirectory } = require("../config/mediaStorage");

function createPropertyMediaController(repository = mediaRepository) {
  async function upload(req, res, next) {
    const files = req.files || [];

    try {
      const propertyId = req.params.id;
      const ownerId = String(req.user.userId);

      if (!/^[1-9]\d*$/.test(propertyId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid property ID.",
        });
      }

      const property = await repository.findOwnedProperty(propertyId, ownerId);

      if (!property) {
        return res.status(404).json({
          success: false,
          message: "Property not found or you do not own it.",
        });
      }

      if (files.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Select at least one file to upload.",
        });
      }

      const totalBytes = files.reduce((sum, file) => sum + file.size, 0);

      if (totalBytes > 100 * 1024 * 1024) {
        await Promise.all(
          files.map((file) =>
            fs
              .unlink(path.join(uploadDirectory, file.filename))
              .catch(() => {}),
          ),
        );

        return res.status(413).json({
          success: false,
          message: "The combined upload size cannot exceed 100 MB.",
        });
      }

      for (const file of files) {
        if (file.mimetype.startsWith("image/") && file.size > 5 * 1024 * 1024) {
          await Promise.all(
            files.map((item) =>
              fs
                .unlink(path.join(uploadDirectory, item.filename))
                .catch(() => {}),
            ),
          );

          return res.status(413).json({
            success: false,
            message: "Each image must be 5 MB or smaller.",
          });
        }
      }

      const savedMedia = await repository.createMany(propertyId, files);

      return res.status(201).json({
        success: true,
        data: savedMedia.map((media) => ({
          ...media,
          url: `/api/properties/${propertyId}/media/${media.id}/file`,
        })),
      });
    } catch (error) {
      await Promise.all(
        files.map((file) =>
          fs.unlink(path.join(uploadDirectory, file.filename)).catch(() => {}),
        ),
      );

      next(error);
    }
  }

  async function list(req, res, next) {
    try {
      const { id: propertyId } = req.params;

      if (!/^[1-9]\d*$/.test(propertyId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid property ID.",
        });
      }

      const property = await repository.findOwnedProperty(
        propertyId,
        String(req.user?.userId || ""),
      );

      if (!property) {
        return res.status(404).json({
          success: false,
          message: "Property not found.",
        });
      }

      const media = await repository.listByProperty(propertyId);

      return res.status(200).json({
        success: true,
        data: media.map((item) => ({
          ...item,
          url: `/api/properties/${propertyId}/media/${item.id}/file`,
        })),
      });
    } catch (error) {
      next(error);
    }
  }

  async function getFile(req, res, next) {
    try {
      const { id: propertyId, mediaId } = req.params;

      if (!/^[1-9]\d*$/.test(propertyId) || !/^[1-9]\d*$/.test(mediaId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid property or media ID.",
        });
      }

      const property = await mediaRepository.findOwnedProperty(
        propertyId,
        String(req.user?.userId || ""),
      );

      const media = await repository.findById(propertyId, mediaId);

      if (!media) {
        return res.status(404).json({
          success: false,
          message: "Media file not found.",
        });
      }

      // A property owner may access media for their own property.
      // Public access is checked separately in the next implementation step.
      if (!property) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to access this media file.",
        });
      }

      const filePath = path.join(uploadDirectory, media.fileName);

      return res.sendFile(filePath, (error) => {
        if (error && !res.headersSent) {
          next(error);
        }
      });
    } catch (error) {
      next(error);
    }
  }

  return { upload, list, getFile };
}

module.exports = {
  ...createPropertyMediaController(),
  createPropertyMediaController,
};
