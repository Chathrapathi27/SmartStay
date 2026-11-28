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

      const userId = String(req.user?.userId || "");

      // Owners can view media for their own listings,
      // including listings that are not publicly available.
      let property = userId
        ? await repository.findOwnedProperty(propertyId, userId)
        : null;

      // Other users can view media only for public listings.
      if (!property) {
        property = await repository.findPublicProperty(propertyId);
      }

      if (!property) {
        return res.status(404).json({
          success: false,
          message: "Property not found or media is not publicly available.",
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

      const userId = String(req.user?.userId || "");

      // Check owner access first.
      let property = userId
        ? await repository.findOwnedProperty(propertyId, userId)
        : null;

      // Otherwise, check public listing visibility.
      if (!property) {
        property = await repository.findPublicProperty(propertyId);
      }

      if (!property) {
        return res.status(404).json({
          success: false,
          message: "Property not found or media is not publicly available.",
        });
      }

      const media = await repository.findById(propertyId, mediaId);

      if (!media) {
        return res.status(404).json({
          success: false,
          message: "Media file not found.",
        });
      }

      const filePath = path.join(
        uploadDirectory,
        path.basename(media.fileName),
      );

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
