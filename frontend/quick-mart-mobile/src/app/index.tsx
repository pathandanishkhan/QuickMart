
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from "react-native";
import {uploadProduct } from "../api/product.api"
import * as ImagePicker from "expo-image-picker";
import axios from "axios";
 
// Change this to your backend's reachable IP address.
// Android emulator: http://10.0.2.2:3000
// Physical phone: http://YOUR_COMPUTER_IP:3000

const API_URL = "http://106.213.87.81:5000";

const SellerAddProductScreen = () => {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("");

  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);

  // Select multiple product images
  const pickImages = async () => {
    try { 
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission required",
          "Please allow photo library access."
        );
        return;
      }

      const remaining = 5 - images.length;

      if (remaining <= 0) {
        Alert.alert("Limit reached", "Maximum 5 images allowed.");
        return;
      }

      const result =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsMultipleSelection: true,
          selectionLimit: remaining,
          quality: 0.8,
        });

      if (!result.canceled) {
        setImages((prev) => [
          ...prev,
          ...result.assets.slice(0, remaining),
        ]);
      }
    } catch (error) {
      Alert.alert("Error", "Unable to select images.");
    }
  };

  // Remove selected image
  const removeImage = (index) => {
    setImages((prev) =>
      prev.filter((_, i) => i !== index)
    );
  };

  // Validate form
  const validateForm = () => {
    if (!name.trim()) {
      Alert.alert("Required", "Enter product name.");
      return false;
    }

    if (!price || !Number.isFinite(Number(price)) ||
        Number(price) <= 0) {
      Alert.alert("Invalid price", "Enter a valid selling price.");
      return false;
    }

    if (!quantity.trim() ||
        !Number.isInteger(Number(quantity)) ||
        Number(quantity) < 0) {
      Alert.alert("Invalid quantity", "Enter a valid stock quantity.");
      return false;
    }

    if (images.length === 0) {
      Alert.alert("Required", "Upload at least one product image.");
      return false;
    }

    return true;
  };

  // Submit product to backend
  const handleSubmit = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);

      const formData = new FormData();

      formData.append("name", name.trim());
      formData.append("price", price);
      formData.append("quantity", quantity);

      // Important: repeated "images" keys
      images.forEach((image, index) => {
        const uri = image.uri;
        const filename =
          image.fileName || `product-${Date.now()}-${index}.jpg`;

        const extension =
          filename.split(".").pop()?.toLowerCase();

        const mimeType =
          extension === "png" ? "image/png" :
          extension === "webp" ? "image/webp" :
          "image/jpeg";

        formData.append("images", {
          uri,
          name: filename,
          type: mimeType,
        });
      });

      const response = await uploadProduct({formData});
      

      Alert.alert(
        "Success!",
        response.data.message || "Product added successfully."
      );

      // Reset form
      setName("");
      setPrice("");
      setQuantity("");
      setImages([]);

    } catch (error) {
      console.log(
        "Product uplod error:",
        error.response?.data || error.message
      );

      Alert.alert(
        "Upload failed",
        error.response?.data?.message ||
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>QuickMart</Text>
          <Text style={styles.subtitle}>Seller Dashboard</Text>
        </View>

        <View style={styles.headerIcon}>
          <Text style={styles.plus}>+</Text>
        </View>
      </View>

      <Text style={styles.heading}>Add New Product</Text>
      <Text style={styles.description}>
        Enter product details and make it available
        to your customers.
      </Text>

      {/* Images */}
      <Text style={styles.label}>Product Images *</Text>

      <TouchableOpacity
        style={styles.uploadBox}
        onPress={pickImages}
        disabled={loading}
      >
        <Text style={styles.uploadIcon}>📸</Text>
        <Text style={styles.uploadTitle}>
          Upload Product Images
        </Text>
        <Text style={styles.uploadSubtitle}>
          Select multiple images from your gallery
        </Text>
        <Text style={styles.uploadHint}>
          Maximum 5 images
        </Text>
      </TouchableOpacity>

      {/* Image Preview */}
      {images.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.previewContainer}
        >
          {images.map((image, index) => (
            <View key={`${image.uri}-${index}`} style={styles.imageWrapper}>
              <Image
                source={{ uri: image.uri }}
                style={styles.previewImage}
              />

              <TouchableOpacity
                style={styles.removeButton}
                onPress={() => removeImage(index)}
                disabled={loading}
              >
                <Text style={styles.removeText}>×</Text>
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}

      {/* Product Name */}
      <Text style={styles.label}>Product Name *</Text>
      <TextInput
        style={styles.input}
        placeholder="e.g. Aashirvaad Atta 5kg"
        placeholderTextColor="#999"
        value={name}
        onChangeText={setName}
        editable={!loading}
      />

      {/* Price and Quantity */}
      <View style={styles.row}>
        <View style={styles.half}>
          <Text style={styles.label}>Price (₹) *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter price"
            placeholderTextColor="#999"
            keyboardType="decimal-pad"
            value={price}
            onChangeText={setPrice}
            editable={!loading}
          />
        </View>

        <View style={styles.half}>
          <Text style={styles.label}>Quantity *</Text>
          <TextInput
            style={styles.input}
            placeholder="Stock quantity"
            placeholderTextColor="#999"
            keyboardType="number-pad"
            value={quantity}
            onChangeText={setQuantity}
            editable={!loading}
          />
        </View>
      </View>

      {/* Submit */}
      <TouchableOpacity
        style={[
          styles.submitButton,
          loading && styles.disabledButton,
        ]}
        onPress={handleSubmit}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitText}>
            + Add Product to QuickMart
          </Text>
        )}
      </TouchableOpacity>

      <Text style={styles.footer}>
        * All fields are required. Your product
        will be submitted for listing.
      </Text>
    </ScrollView>
  );
};

export default SellerAddProductScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F7F9F8",
  },

  content: {
    padding: 20,
    paddingBottom: 40,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 28,
  },

  brand: {
    fontSize: 25,
    fontWeight: "800",
    color: "#16834A",
  },

  subtitle: {
    color: "#777",
    fontSize: 13,
    marginTop: 3,
  },

  headerIcon: {
    width: 43,
    height: 43,
    borderRadius: 12,
    backgroundColor: "#E4F5EA",
    justifyContent: "center",
    alignItems: "center",
  },

  plus: {
    color: "#16834A",
    fontSize: 28,
    fontWeight: "600",
  },

  heading: {
    fontSize: 25,
    fontWeight: "800",
    color: "#202820",
  },

  description: {
    fontSize: 14,
    color: "#777",
    marginTop: 7,
    marginBottom: 25,
    lineHeight: 21,
  },

  label: {
    fontSize: 15,
    fontWeight: "700",
    color: "#252B26",
    marginBottom: 10,
    marginTop: 19,
  },

  uploadBox: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#16834A",
    backgroundColor: "#F0F9F3",
    borderRadius: 15,
    padding: 25,
    alignItems: "center",
  },

  uploadIcon: {
    fontSize: 35,
    marginBottom: 10,
  },

  uploadTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#16834A",
  },

  uploadSubtitle: {
    color: "#777",
    fontSize: 12,
    marginTop: 7,
    textAlign: "center",
  },

  uploadHint: {
    color: "#16834A",
    fontSize: 12,
    marginTop: 10,
    fontWeight: "600",
  },

  previewContainer: {
    marginTop: 15,
  },

  imageWrapper: {
    position: "relative",
    marginRight: 12,
  },

  previewImage: {
    width: 95,
    height: 95,
    borderRadius: 12,
    backgroundColor: "#eee",
  },

  removeButton: {
    position: "absolute",
    top: -7,
    right: -7,
    backgroundColor: "#D93636",
    width: 25,
    height: 25,
    borderRadius: 15,
    justifyContent: "center",
    alignItems: "center",
  },

  removeText: {
    color: "#fff",
    fontSize: 19,
    fontWeight: "700",
    lineHeight: 22,
  },

  input: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E1E5E2",
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 15,
    color: "#222",
  },

  row: {
    flexDirection: "row",
    gap: 12,
  },

  half: {
    flex: 1,
  },

  submitButton: {
    backgroundColor: "#16834A",
    borderRadius: 12,
    padding: 17,
    alignItems: "center",
    marginTop: 30,
  },

  disabledButton: {
    opacity: 0.6,
  },

  submitText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },

  footer: {
    fontSize: 12,
    color: "#888",
    textAlign: "center",
    marginTop: 18,
    lineHeight: 19,
  },
});
