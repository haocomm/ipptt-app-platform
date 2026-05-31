import mongoose, { Schema, Document } from 'mongoose';

export interface IConfigTemplateDocument extends Document {
  name: string;
  templateXml: string;
  variables: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

const configTemplateSchema = new Schema<IConfigTemplateDocument>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    templateXml: {
      type: String,
      required: true,
    },
    variables: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

export const ConfigTemplate = mongoose.model<IConfigTemplateDocument>('ConfigTemplate', configTemplateSchema);
