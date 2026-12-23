import { supabase } from './client';

export const votingService = {
  async getVotingStatus(roundId: string): Promise<string[]> {
    const { data, error } = await supabase.rpc('get_voting_status', {
      p_round_id: roundId,
    });

    if (error) throw error;
    return ((data ?? []) as { voter_id: string }[]).map((r) => r.voter_id);
  },

  async getMyVote(roundId: string, voterId: string): Promise<string | null> {
    const { data, error } = await supabase
      .from('votes')
      .select('suspected_player_id')
      .eq('round_id', roundId)
      .eq('voter_id', voterId)
      .maybeSingle();

    if (error) throw error;
    return data?.suspected_player_id ?? null;
  },

  async submitVote(params: {
    roundId: string;
    voterId: string;
    suspectedPlayerId: string;
  }): Promise<void> {
    if (params.voterId === params.suspectedPlayerId) {
      throw new Error('CANNOT_VOTE_SELF');
    }

    const { error } = await supabase.from('votes').insert({
      round_id: params.roundId,
      voter_id: params.voterId,
      suspected_player_id: params.suspectedPlayerId,
    });

    if (error) throw error;
  },
};
