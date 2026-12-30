-- Governance enums

CREATE TYPE "ProposalStatus" AS ENUM (
    'scheduled',
    'active',
    'approved',
    'rejected',
    'cancelled'
);

CREATE TYPE "ProposalCategory" AS ENUM (
    'renovation',
    'budget',
    'liquidation',
    'policy',
    'other'
);

CREATE TYPE "VoteChoice" AS ENUM (
    'approve',
    'reject',
    'abstain'
);

-- Governance proposals

CREATE TABLE "governance_proposals" (
    "id" UUID NOT NULL,
    "reference" TEXT NOT NULL,
    "property_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "ProposalCategory" NOT NULL DEFAULT 'other',
    "documents" JSONB,
    "status" "ProposalStatus" NOT NULL DEFAULT 'active',
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "quorum_percent" DECIMAL(5,2) NOT NULL DEFAULT 50,
    "approval_threshold_percent" DECIMAL(5,2) NOT NULL DEFAULT 50,
    "total_voting_power" INTEGER NOT NULL,
    "yes_power" INTEGER,
    "no_power" INTEGER,
    "abstain_power" INTEGER,
    "participation_percent" DECIMAL(6,2),
    "approval_percent" DECIMAL(6,2),
    "outcome_reason" TEXT,
    "decided_at" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),
    "cancel_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "governance_proposals_pkey" PRIMARY KEY ("id")
);

-- Proposal votes

CREATE TABLE "proposal_votes" (
    "id" UUID NOT NULL,
    "proposal_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "choice" "VoteChoice" NOT NULL,
    "weight" INTEGER NOT NULL,
    "receipt_hash" TEXT NOT NULL,
    "change_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "proposal_votes_pkey" PRIMARY KEY ("id")
);

-- Proposal vote audit logs

CREATE TABLE "proposal_vote_logs" (
    "id" UUID NOT NULL,
    "proposal_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "choice" "VoteChoice" NOT NULL,
    "previous" "VoteChoice",
    "weight" INTEGER NOT NULL,
    "receipt_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "proposal_vote_logs_pkey" PRIMARY KEY ("id")
);

-- Indexes

CREATE UNIQUE INDEX "governance_proposals_reference_key"
ON "governance_proposals"("reference");

CREATE INDEX "governance_proposals_property_id_status_idx"
ON "governance_proposals"("property_id", "status");

CREATE INDEX "governance_proposals_status_ends_at_idx"
ON "governance_proposals"("status", "ends_at");

CREATE INDEX "proposal_votes_proposal_id_choice_idx"
ON "proposal_votes"("proposal_id", "choice");

CREATE INDEX "proposal_votes_user_id_idx"
ON "proposal_votes"("user_id");

CREATE UNIQUE INDEX "proposal_votes_proposal_id_user_id_key"
ON "proposal_votes"("proposal_id", "user_id");

CREATE INDEX "proposal_vote_logs_proposal_id_created_at_idx"
ON "proposal_vote_logs"("proposal_id", "created_at");

CREATE INDEX "proposal_vote_logs_user_id_idx"
ON "proposal_vote_logs"("user_id");

-- Foreign keys

ALTER TABLE "governance_proposals"
ADD CONSTRAINT "governance_proposals_property_id_fkey"
FOREIGN KEY ("property_id") REFERENCES "properties"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "governance_proposals"
ADD CONSTRAINT "governance_proposals_created_by_fkey"
FOREIGN KEY ("created_by") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "proposal_votes"
ADD CONSTRAINT "proposal_votes_proposal_id_fkey"
FOREIGN KEY ("proposal_id") REFERENCES "governance_proposals"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "proposal_votes"
ADD CONSTRAINT "proposal_votes_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "proposal_vote_logs"
ADD CONSTRAINT "proposal_vote_logs_proposal_id_fkey"
FOREIGN KEY ("proposal_id") REFERENCES "governance_proposals"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "proposal_vote_logs"
ADD CONSTRAINT "proposal_vote_logs_user_id_fkey"
FOREIGN KEY ("user_id") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
