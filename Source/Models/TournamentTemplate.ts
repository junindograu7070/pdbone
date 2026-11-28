import mongoose, { Schema, Document } from "mongoose";
import { TournamentInput } from "./Tournament";

// Dados de um template: tudo que o /create pede, exceto o que muda a cada criação
// (id, horários e contagem de inscritos, que são definidos no /quickcreate).
export type TournamentTemplateData = Omit<
  TournamentInput,
  "TournamentId" | "StartTime" | "SignupStart" | "CurrentInvites" | "PrizepoolId"
>;

export interface ITournamentTemplate extends Document {
  Name: string;
  GuildId: string;
  CreatedBy: string;
  Data: TournamentTemplateData;
  CreatedAt: Date;
}

const TournamentTemplateDataSchema = new Schema(
  {
    MaxInvites: { type: Number, required: true },
    MinPlayersPerMatch: { type: Number, required: true },
    MaxPlayersPerMatch: { type: Number, required: true },
    TournamentName: { type: String, required: true },
    TournamentImage: { type: String },
    TournamentColor: { type: String },
    EntryFee: { type: Number, required: true },
    PartySize: { type: Number, required: true },
    Status: { type: Number, required: true },
    TournamentType: { type: Number, required: true },
    Phases: [
      {
        PhaseType: { type: String, required: true },
        Maps: { type: [String], required: true },
        IsPhase: { type: Boolean, required: true },
        GroupCount: { type: Number, required: false },
        MaxLoses: { type: Number, required: false },
        RoundCount: { type: Number, required: true },
        MaxTeams: { type: Number, required: false },
      },
    ],
    Region: { type: String, required: true },
    RoundCount: { type: Number, required: true },
    CurrentPhaseId: { type: Number, required: true },
    Properties: {
      DisabledEmotes: [{ type: Number, required: false }],
      IsInvitationOnly: { type: Boolean, required: true },
      InvitedIds: [{ type: String, required: false }],
      AdminIds: [{ type: String, required: false }],
      StreamURL: [{ type: String, required: false }],
    },
    PrizePool: { type: Number, required: false, default: 0 },
    Prizes: [
      {
        position: { type: Number, required: true },
        amount: { type: Number, required: true },
      },
    ],
  },
  { _id: false }
);

const TournamentTemplateSchema = new Schema<ITournamentTemplate>({
  Name: { type: String, required: true },
  GuildId: { type: String, required: true },
  CreatedBy: { type: String, required: true },
  Data: { type: TournamentTemplateDataSchema, required: true },
  CreatedAt: { type: Date, default: Date.now },
});

// Um template com o mesmo nome não pode se repetir dentro do mesmo servidor Discord.
TournamentTemplateSchema.index({ GuildId: 1, Name: 1 }, { unique: true });

export const TournamentTemplate = mongoose.model<ITournamentTemplate>(
  "TournamentTemplate",
  TournamentTemplateSchema
);
